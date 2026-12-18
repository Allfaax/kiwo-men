const { z } = require("zod");
const Order = require("../models/order.model");
const User = require("../models/user.model");
const Returns = require("../models/returnRequest.model");
const inventory = require("./inventory.service");
const { fail } = require("../config/checkout");

const timezone = "Asia/Kolkata",
  day = 86400000,
  hour = day / 24;
const dateKey = new Intl.DateTimeFormat("sv-SE", {
  timeZone: timezone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const midnight = (date) => Date.parse(date + "T00:00:00+05:30");
const ranges = z.union([
  z.strictObject({
    range: z.enum(["today", "7", "30", "90", "month"]).default("30"),
  }),
  z.strictObject({
    range: z.literal("custom"),
    from: z.iso.date(),
    to: z.iso.date(),
  }),
]);
function period(query, now) {
  const parsed = ranges.safeParse(query);
  if (!parsed.success) fail("Choose a valid range and calendar dates.", 400);
  const { range, from, to } = parsed.data;
  const today = dateKey.format(now);
  const end = midnight(to || today) + day;
  const start =
    range === "custom"
      ? midnight(from)
      : range === "month"
        ? midnight(today.slice(0, 8) + "01")
        : end - (range === "today" ? 1 : Number(range)) * day;
  if (start >= end || end > midnight(today) + day || end - start > 3660 * day)
    fail(
      "Select up to ten years in chronological order without future dates.",
      400,
    );
  const days = (end - start) / day;
  const step =
    days === 1 ? hour : days <= 60 ? day : days <= 365 ? day * 7 : day * 30;
  const stop = Math.min(end, +now + 1);
  return {
    from: dateKey.format(start),
    to: dateKey.format(end - 1),
    createdAt: { $gte: new Date(start), $lt: new Date(stop) },
    step,
    count: Math.ceil((stop - start) / step),
  };
}
const accepted = {
  $match: {
    key: { $type: "string" },
    status: { $in: ["confirmed", "shipped", "out_for_delivery", "delivered"] },
    total: { $type: "number" },
  },
};
const original = {
  $ifNull: [
    { $round: [{ $multiply: ["$total", 100] }, 0] },
    "$totalAmountPaise",
  ],
};
const returned = {
  $sum: {
    $map: {
      input: { $ifNull: ["$items", []] },
      as: "line",
      in: {
        $sum: {
          $map: {
            input: { $ifNull: ["$$line.units", []] },
            as: "unit",
            in: {
              $cond: [{ $eq: ["$$unit.state", "returned"] }, "$$unit.net", 0],
            },
          },
        },
      },
    },
  },
};
const byStatus = { $group: { _id: "$status", count: { $sum: 1 } } };
const counts = (rows) => Object.fromEntries(rows.map((r) => [r._id, r.count]));
const lookup = (from, localField, as, fields) => ({
  $lookup: {
    from,
    localField,
    foreignField: "_id",
    as,
    pipeline: [{ $project: fields }],
  },
});
const netUnits = {
  $size: {
    $filter: {
      input: { $ifNull: ["$items.units", []] },
      as: "u",
      cond: { $in: ["$$u.state", ["active", "requested"]] },
    },
  },
};
async function report({ createdAt, step }) {
  const [result] = await Order.aggregate([
    { $match: { createdAt } },
    { $sort: { createdAt: -1, _id: -1 } },
    {
      $project: {
        createdAt: 1,
        user: 1,
        reference: { $ifNull: ["$reference", "$orderId"] },
        status: { $ifNull: ["$status", "$orderStatus"] },
        key: 1,
        total: 1,
        totalAmountPaise: 1,
        cancelledPaise: 1,
        "items.productId": 1,
        "items.name": 1,
        "items.image": 1,
        "items.units": 1,
      },
    },
    {
      $facet: {
        statuses: [byStatus],
        recent: [
          { $limit: 5 },
          lookup("users", "user", "customer", { name: 1 }),
          {
            $project: {
              reference: 1,
              createdAt: 1,
              status: 1,
              originalPaise: original,
              customer: { $first: "$customer.name" },
            },
          },
        ],
        trend: [
          accepted,
          {
            $group: {
              _id: {
                $floor: {
                  $divide: [
                    { $subtract: ["$createdAt", createdAt.$gte] },
                    step,
                  ],
                },
              },
              orders: { $sum: 1 },
              value: {
                $sum: {
                  $subtract: [
                    original,
                    { $add: [{ $ifNull: ["$cancelledPaise", 0] }, returned] },
                  ],
                },
              },
            },
          },
        ],
        products: [
          accepted,
          { $unwind: "$items" },
          {
            $project: {
              name: "$items.name",
              image: "$items.image",
              product: "$items.productId",
              units: netUnits,
            },
          },
          { $match: { units: { $gt: 0 }, product: { $ne: null } } },
          {
            $group: {
              _id: "$product",
              name: { $first: "$name" },
              image: { $first: "$image" },
              units: { $sum: "$units" },
            },
          },
          lookup("products", "_id", "catalog", {
            category: 1,
            isPublished: 1,
            isDeleted: 1,
          }),
          { $set: { catalog: { $first: "$catalog" } } },
          lookup("categories", "catalog.category", "group", {
            name: 1,
            isDeleted: 1,
          }),
          { $set: { group: { $first: "$group" } } },
          {
            $project: {
              name: 1,
              image: 1,
              units: 1,
              available: {
                $and: [
                  { $eq: ["$catalog.isPublished", true] },
                  { $eq: ["$catalog.isDeleted", false] },
                ],
              },
              category: {
                $cond: [
                  {
                    $and: [
                      { $eq: ["$group.isDeleted", false] },
                      { $eq: ["$catalog.isDeleted", false] },
                    ],
                  },
                  "$group.name",
                  "Category unavailable",
                ],
              },
            },
          },
          {
            $group: {
              _id: "$category",
              units: { $sum: "$units" },
              leaders: {
                $topN: {
                  n: 5,
                  sortBy: { units: -1, _id: 1 },
                  output: "$$ROOT",
                },
              },
            },
          },
          { $sort: { units: -1, _id: 1 } },
        ],
      },
    },
  ]);
  return result;
}

exports.dashboard = async (query, now = new Date()) => {
  const p = period(query, now);
  const [result, customers, orders, returns, stock] = await Promise.all([
    report(p),
    User.countDocuments({ role: "customer", createdAt: p.createdAt }),
    Order.aggregate([
      { $match: { status: { $in: ["pending", "confirmed"] } } },
      byStatus,
    ]),
    Returns.aggregate([
      {
        $match: {
          status: {
            $in: ["requested", "under_review", "approved", "received"],
          },
        },
      },
      byStatus,
    ]),
    inventory.list({ page: 1, size: 1 }),
  ]);
  const statuses = counts(result.statuses);
  const series = Array.from({ length: p.count }, (_, i) => ({
    at: new Date(+p.createdAt.$gte + p.step * i),
    value: 0,
  }));
  let value = 0,
    included = 0;
  for (const row of result.trend) {
    series[row._id].value = row.value;
    value += row.value;
    included += row.orders;
  }
  const top = result.products
    .flatMap((group) => group.leaders)
    .sort(
      (a, b) => b.units - a.units || String(a._id).localeCompare(String(b._id)),
    )
    .slice(0, 5);
  const categories = result.products.map(({ _id, units }) => ({
    name: _id,
    units,
  }));
  return {
    period: { from: p.from, to: p.to, hours: p.step / hour, timezone },
    metrics: {
      value,
      orders: Object.values(statuses).reduce((a, b) => a + b, 0),
      customers,
      included,
      average: included ? Math.round(value / included) : null,
    },
    statuses,
    series,
    recent: result.recent,
    top,
    categories,
    current: {
      orders: counts(orders),
      returns: counts(returns),
      stock: stock.summary,
      lowStockLimit: stock.lowStockLimit,
    },
  };
};
