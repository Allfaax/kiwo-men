const Decimal = require("decimal.js");
const Coupon = require("../models/coupon.model");
const { fail } = require("../config/checkout");

exports.list = () => Coupon.find().sort("-createdAt");
exports.create = (data) => Coupon.create(data);
exports.edit = async (_id, data) => {
  const coupon = await Coupon.findOneAndUpdate(
    { _id, used: { $lte: data.limit } },
    { $set: data },
    { returnDocument: "after" },
  );
  return (
    coupon ||
    fail("Check the coupon ID and keep the limit at or above current usage.")
  );
};
exports.remove = async (_id) => {
  const result = await Coupon.deleteOne({ _id, used: 0 });
  if (!result.deletedCount) fail("Only unused coupons can be deleted.");
  return result;
};

const capacity = { $expr: { $lt: ["$used", "$limit"] } };
exports.available = () =>
  Coupon.find({
    active: true,
    expiresAt: { $gt: new Date() },
    ...capacity,
  }).select("code title description kind value minimum maximum expiresAt");

exports.discount = async (code, total, session) => {
  if (!code) return { couponDiscount: 0 };
  const c = await Coupon.findOne({ code }).session(session);
  if (!c || !c.active) fail("Invalid or inactive coupon.");
  if (c.expiresAt <= new Date()) fail("This coupon has expired.");
  if (c.used >= c.limit) fail("This coupon has reached its usage limit.");
  if (total < c.minimum)
    fail("Minimum purchase is ₹" + c.minimum + " after product discounts.");
  const amount =
    c.kind === "fixed" ? c.value : new Decimal(total).times(c.value).div(100);
  const discount = Decimal.min(
    total,
    c.maximum ?? total,
    amount,
  ).toDecimalPlaces(2);
  if (discount.isZero()) fail("This coupon gives no discount on these items.");
  return { couponId: c._id, couponDiscount: discount.toNumber() };
};

exports.reserve = async (_id, session) => {
  const update = await Coupon.updateOne(
    {
      _id,
      active: true,
      expiresAt: { $gt: new Date() },
      ...capacity,
    },
    { $inc: { used: 1 } },
    { session },
  );
  if (!update.modifiedCount) fail("Coupon is no longer available.");
};
