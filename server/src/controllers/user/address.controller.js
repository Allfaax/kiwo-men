
const {
   addAddress,
   getAddresses, 
   updateAddress,
   deleteAddress,
   setDefaultAddress,
  } = require("../../services/address.service");



const createAddress = async (req, res, next) => {
  try {
    const address = await addAddress(
      req.user._id,
      req.body
    );

    res.status(201).json({
      success: true,
      message: "Address added successfully",
      data: address,
    });
  } catch (error) {
    next(error);
  }
};




const listAddresses = async (req, res, next) => {
  try {
    const addresses = await getAddresses(req.user._id);

    res.status(200).json({
      success: true,
      data: addresses,
    });
  } catch (error) {
    next(error);
  }
};



const editAddress = async (req, res, next) => {
  try {
    const address = await updateAddress(
      req.user._id,
      req.params.addressId,
      req.body
    );

    res.status(200).json({
      success: true,
      message: "Address updated successfully",
      data: address,
    });
  } catch (error) {
    next(error);
  }
};




const removeAddress = async (req, res, next) => {
  try {
    const result = await deleteAddress(
      req.user._id,
      req.params.addressId
    );

    res.status(200).json({
      success: true,
      message: result.message,
    });
  } catch (error) {
    next(error);
  }
};



const makeDefaultAddress = async (req, res, next) => {
  try {
    const address = await setDefaultAddress(
      req.user._id,
      req.params.addressId
    );

    res.status(200).json({
      success: true,
      message: "Default address updated successfully",
      data: address,
    });
  } catch (error) {
    next(error);
  }
};



module.exports = {
   createAddress,
   listAddresses,
   editAddress, 
   removeAddress,
   makeDefaultAddress,  
  };
