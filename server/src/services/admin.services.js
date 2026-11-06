const User = require("../models/user.model");
const mongoose = require("mongoose");

const getCustomers = async ({ page, limit, search }) => {
  const filter = {
    role: "customer",
  };

  if (search) {
    const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    filter.$or = [
      { name: { $regex: escapedSearch, $options: "i" } },
      { email: { $regex: escapedSearch, $options: "i" } },
    ];
  }

  const skip = (page - 1) * limit;

  const [customers, totalCustomers] = await Promise.all([
    User.find(filter)
      .select("name email isBlocked isEmailVerified createdAt")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),

    User.countDocuments(filter),
  ]);

  return {
    customers,
    pagination: {
      currentPage: page,
      totalPages: Math.ceil(totalCustomers / limit),
      totalCustomers,
      limit,
    },
  };
};



const updateCustomerBlockStatus = async (userId, isBlocked) => {
  if (!mongoose.isValidObjectId(userId)) {
    const error = new Error("Invalid customer ID");
    error.statusCode = 400;
    throw error;
  }

  const customer = await User.findOneAndUpdate(
    {
      _id: userId,
      role: "customer",
    },
    {
      $set: { isBlocked },
    },
    {
      returnDocument: "after",
      runValidators: true,
    }
  ).select("name email isBlocked");

  if (!customer) {
    const error = new Error("Customer not found");
    error.statusCode = 404;
    throw error;
  }

  return customer;
};

const blockCustomer = async (userId) => {
  return updateCustomerBlockStatus(userId, true);
};

const unblockCustomer = async (userId) => {
  return updateCustomerBlockStatus(userId, false);
};




module.exports = {
  getCustomers,
  blockCustomer,
  unblockCustomer,
};