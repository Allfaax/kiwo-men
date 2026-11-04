
const User = require("../models/user.model");

async function addAddress(userId, addressData) {
  const user = await User.findById(userId);

  if (!user) {
    const error = new Error("User not found");
    error.statusCode = 404;
    throw error;
  }

  // First address must automatically become default.
  const isFirstAddress = user.addresses.length === 0;

  const shouldBeDefault =
    isFirstAddress || addressData.isDefault === true;

  // If the new address is default, remove the
  // default flag from all existing addresses.
  if (shouldBeDefault) {
    user.addresses.forEach((address) => {
      address.isDefault = false;
    });
  }

  user.addresses.push({
    ...addressData,
    isDefault: shouldBeDefault,
  });

  await user.save();

  // Return the newly created address.
  return user.addresses[user.addresses.length - 1];
}



async function getAddresses(userId) {
  const user = await User.findById(userId).select("addresses");

  if (!user) {
    const error = new Error("User not found");
    error.statusCode = 404;
    throw error;
  }

  return user.addresses;
}

async function updateAddress(userId, addressId, updates) {
  const user = await User.findById(userId);

  if (!user) {
    const error = new Error("User not found");
    error.statusCode = 404;
    throw error;
  }

  const address = user.addresses.id(addressId);

  if (!address) {
    const error = new Error("Address not found");
    error.statusCode = 404;
    throw error;
  }

  address.set(updates);

  await user.save();

  return address;
}





async function deleteAddress(userId, addressId) {
  const user = await User.findById(userId);

  if (!user) {
    const error = new Error("User not found");
    error.statusCode = 404;
    throw error;
  }

  const address = user.addresses.id(addressId);

  if (!address) {
    const error = new Error("Address not found");
    error.statusCode = 404;
    throw error;
  }

  const wasDefault = address.isDefault;

  // Remove the selected address.
  user.addresses.pull({ _id: address._id });

  // If the deleted address was default,
  // assign another address as default.
  if (wasDefault && user.addresses.length > 0) {
    user.addresses.forEach((item) => {
      item.isDefault = false;
    });

    user.addresses[0].isDefault = true;
  }

  await user.save();

  return {
    message: "Address deleted successfully",
  };
}




async function setDefaultAddress(userId, addressId) {
  const user = await User.findById(userId);

  if (!user) {
    const error = new Error("User not found");
    error.statusCode = 404;
    throw error;
  }

  const selectedAddress = user.addresses.id(addressId);

  if (!selectedAddress) {
    const error = new Error("Address not found");
    error.statusCode = 404;
    throw error;
  }

  user.addresses.forEach((address) => {
    address.isDefault =
      address._id.toString() === selectedAddress._id.toString();
  });

  await user.save();

  return selectedAddress;
}



module.exports = {
   addAddress,
   getAddresses,
   updateAddress,
   deleteAddress,
   setDefaultAddress,
  };
