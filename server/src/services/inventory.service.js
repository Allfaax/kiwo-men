const mongoose = require("mongoose");
const Product = require("../models/product.model");
const Movement = require("../models/inventoryMovement.model");
const { fail } = require("../config/checkout");

const lowStockLimit = 5;
const objectId = (value) => new mongoose.Types.ObjectId(value);
const zero = { products: 0, units: 0, in_stock: 0, low: 0, out: 0 };

exports.list = async ({ page, size, q, category, type, status, sort }) => {
  const match = {};
  if (q) match.name = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  if (category) match.category = objectId(category);
  if (type) match.hasVariants = type === "variable";
  if (status) match.status = status;
  const ordering = {
    high: { stock: -1 },
    low: { stock: 1 },
    reverse: { name: -1 },
  }[sort] || { name: 1 };
  const counts = (key) => ({
    $sum: { $cond: [{ $eq: ["$status", key] }, 1, 0] },
  });
  const [result] = await Product.aggregate([
    { $match: { isDeleted: false } },
    {
      $project: {
        name: 1,
        category: 1,
        hasVariants: 1,
        updatedAt: 1,
        version: { $ifNull: ["$__v", 0] },
        image: { $first: "$images.url" },
        row: { $cond: ["$hasVariants", "$variants", [{ stock: "$stock" }]] },
      },
    },
    { $unwind: "$row" },
    {
      $project: {
        name: 1,
        category: 1,
        hasVariants: 1,
        updatedAt: 1,
        version: 1,
        image: 1,
        variant: { $ifNull: ["$row._id", null] },
        attributes: "$row.attributes",
        stock: "$row.stock",
        status: {
          $cond: [
            { $eq: ["$row.stock", 0] },
            "out",
            {
              $cond: [
                { $lte: ["$row.stock", lowStockLimit] },
                "low",
                "in_stock",
              ],
            },
          ],
        },
      },
    },
    {
      $facet: {
        summary: [
          {
            $group: {
              _id: "$_id",
              units: { $sum: "$stock" },
              in_stock: counts("in_stock"),
              low: counts("low"),
              out: counts("out"),
            },
          },
          {
            $group: {
              _id: null,
              products: { $sum: 1 },
              units: { $sum: "$units" },
              in_stock: { $sum: "$in_stock" },
              low: { $sum: "$low" },
              out: { $sum: "$out" },
            },
          },
        ],
        categories: [
          { $group: { _id: "$category" } },
          {
            $lookup: {
              from: "categories",
              localField: "_id",
              foreignField: "_id",
              as: "info",
            },
          },
          {
            $project: {
              name: {
                $ifNull: [{ $first: "$info.name" }, "Unavailable category"],
              },
            },
          },
          { $sort: { name: 1 } },
        ],
        data: [
          { $match: match },
          { $sort: { ...ordering, _id: 1, variant: 1 } },
          { $skip: (page - 1) * size },
          { $limit: size },
        ],
        count: [{ $match: match }, { $count: "n" }],
      },
    },
  ]).collation({ locale: "en", strength: 2 });
  return {
    data: result.data,
    categories: result.categories,
    summary: result.summary[0] || zero,
    lowStockLimit,
    total: result.count[0]?.n || 0,
    page,
    size,
  };
};

exports.history = async (product, { variant, page, size }) => {
  const filter = { product, variant: variant || null };
  const data = await Movement.find(filter)
    .sort("-createdAt -_id")
    .skip((page - 1) * size)
    .limit(size)
    .lean();
  return { data, page, size, total: await Movement.countDocuments(filter) };
};

async function record(session, fields, before, after) {
  if (!Number.isSafeInteger(after) || after < 0)
    fail("Stock must be a non-negative safe whole number.", 400);
  await new Movement({ ...fields, before, after, change: after - before }).save(
    { session },
  );
}

// Keep the guarded stock write and its pre-image in the caller's transaction.
exports.move = async (session, filter, inc, variant, details) => {
  const prior = await Product.findOneAndUpdate(
    filter,
    { $inc: inc },
    {
      session,
      returnDocument: "before",
      projection: { stock: 1, variants: 1 },
    },
  ).lean();
  if (!prior) return false;
  const before = variant
    ? prior.variants.find((v) => String(v._id) === String(variant)).stock
    : prior.stock;
  const delta = inc[variant ? "variants.$.stock" : "stock"];
  if (delta)
    await record(
      session,
      { product: prior._id, variant, ...details },
      before,
      before + delta,
    );
  return true;
};

exports.adjust = async (
  product,
  admin,
  { variant, version, quantity, type, reason, key },
) =>
  mongoose.connection.transaction(async (session) => {
    const operation = "manual:" + key;
    if (await Movement.exists({ operation }).session(session))
      fail("Adjustment already recorded. Refresh inventory.");
    const item = await Product.findOne({
      _id: product,
      isDeleted: false,
      hasVariants: Boolean(variant),
    }).session(session);
    const target = variant ? item?.variants.id(variant) : item;
    if (!target || (item.__v ?? 0) !== version)
      fail("Stock changed. Refresh inventory and review the new quantity.");
    if (item.checkoutHolds > 0)
      fail("Stock is reserved for checkout. Retry after payment or expiry.");
    const delta =
      type === "correct"
        ? quantity - target.stock
        : type === "remove"
          ? -quantity
          : quantity;
    if (!delta) fail("Choose a different stock quantity.", 400);
    if (target.stock + delta < 0) fail("Insufficient available stock.", 400);
    const filter = { _id: product, __v: item.__v ?? { $exists: false } };
    if (variant) filter["variants._id"] = variant;
    const changed = await exports.move(
      session,
      filter,
      { __v: 1, [variant ? "variants.$.stock" : "stock"]: delta },
      variant,
      { type, operation, admin, reason },
    );
    if (!changed) fail("Stock changed. Refresh inventory.");
    return { stock: target.stock + delta };
  });

// The catalog editor also supports variant creation, removal and product type changes.
const quantities = (p) =>
  new Map(
    p.hasVariants
      ? p.variants.map((v) => [String(v._id), v.stock])
      : [[null, p.stock]],
  );
exports.saveEdited = async (original, product, admin, reason) => {
  const old = quantities(original),
    current = quantities(product);
  const changes = [];
  for (const variant of new Set([...old.keys(), ...current.keys()])) {
    const before = old.get(variant) ?? 0,
      after = current.get(variant) ?? 0;
    if (before !== after) changes.push({ variant, before, after });
  }
  if (!changes.length) return product.save();
  if (!reason?.trim() || !admin)
    fail("Enter a reason for changing stock.", 400);
  await mongoose.connection.transaction(async (session) => {
    await product.save({ session });
    for (const { variant, before, after } of changes)
      await record(
        session,
        {
          product: product._id,
          variant,
          type: "correct",
          admin,
          reason,
          operation: ["edit", product._id, product.__v, variant].join(":"),
        },
        before,
        after,
      );
  });
};
