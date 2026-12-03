const {
  getCustomers,
  blockCustomer,
  unblockCustomer,} = require("../../services/admin.services");

const getCustomersController = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);

    const limit = Math.min(
      50,
      Math.max(1, parseInt(req.query.limit, 10) || 10)
    );

    const search = req.query.search?.trim() || "";

    const result = await getCustomers({
      page,
      limit,
      search,
    });

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};



const blockCustomerController = async (req, res, next) => {
  try {
    const customer = await blockCustomer(req.params.userId);

    res.status(200).json({
      success: true,
      message: "Customer blocked successfully",
      data: customer,
    });
  } catch (error) {
    next(error);
  }
};




const unblockCustomerController = async (req, res, next) => {
  try {
    const customer = await unblockCustomer(req.params.userId);

    res.status(200).json({
      success: true,
      message: "Customer unblocked successfully",
      data: customer,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCustomersController,
  blockCustomerController,
  unblockCustomerController,
};