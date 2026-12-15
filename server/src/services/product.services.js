const mongoose = require("mongoose");

const Product = require("../models/product.model");
const Category = require("../models/category.model");

const {
  uploadProductImages,
  deleteProductImage,
} = require("./upload.service");

const {
  calculateDiscountedPrice,
  getProductPricing,
} = require("../utils/pricing.utils");


// ------------------------------------
// Create Product
// ------------------------------------

const createProduct = async ({ productData, imageBuffers = [] }) => {

  // 1. Verify that the category exists and is active.

  const category = await Category.findOne({
    _id: productData.category,
    isDeleted: false,
  }).select("_id");

  if (!category) {
    const error = new Error("Category not found");
    error.statusCode = 404;
    throw error;
  }


  // 2. Generate product ID before uploading images.

  const productId = new mongoose.Types.ObjectId();

  let uploadedImages = [];


  // 3. Upload product images to Cloudinary.

  if (imageBuffers.length > 0) {
    uploadedImages = await uploadProductImages(
      imageBuffers,
      productId
    );
  }


  // 4. Save product in MongoDB.

  try {

    const product = await Product.create({
      _id: productId,
      ...productData,
      images: uploadedImages,
    });

    return product;

  } catch (error) {

    // 5. If database creation fails,
    // remove the images already uploaded to Cloudinary.

    await Promise.allSettled(
      uploadedImages.map((image) =>
        deleteProductImage(image.publicId)
      )
    );

    throw error;
  }
};




// ------------------------------------
// Get Products (Admin)
// ------------------------------------

const getProducts = async ({
  page,
  limit,
  search,
  category,
  isPublished,
}) => {

  // 1. Start with non-deleted products.

  const filter = {
    isDeleted: false,
  };


  // 2. Search by product name or description.

  if (search) {
    const escapedSearch = search.replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&"
    );

    filter.$or = [
      {
        name: {
          $regex: escapedSearch,
          $options: "i",
        },
      },
      {
        description: {
          $regex: escapedSearch,
          $options: "i",
        },
      },
    ];
  }


  // 3. Filter by category.

  if (category) {
    if (!mongoose.Types.ObjectId.isValid(category)) {
      const error = new Error("Invalid category ID");
      error.statusCode = 400;
      throw error;
    }

    filter.category = category;
  }


  // 4. Filter by publication status.

  if (typeof isPublished === "boolean") {
    filter.isPublished = isPublished;
  }


  // 5. Calculate pagination.

  const skip = (page - 1) * limit;


  // 6. Fetch products and total count concurrently.

  const [products, totalProducts] = await Promise.all([

    Product.find(filter)
      .populate("category", "name slug")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),

    Product.countDocuments(filter),

  ]);


  // 7. Return products and pagination information.

  return {
    products,

    pagination: {
      currentPage: page,
      totalPages: Math.ceil(totalProducts / limit),
      totalProducts,
      limit,
    },
  };
};



// ------------------------------------
// Update Product
// ------------------------------------


const updateProduct = async (
  productId,
  { productData, imageBuffers = [] }
) => {

  // 1. Validate Product ID

  if (!/^[0-9a-fA-F]{24}$/.test(productId)) {
    const error = new Error("Invalid product ID");
    error.statusCode = 400;
    throw error;
  }


  // 2. Find existing product

  const product = await Product.findOne({
    _id: productId,
    isDeleted: false,
  });

  if (!product) {
    const error = new Error("Product not found");
    error.statusCode = 404;
    throw error;
  }

// ------------------------------------
// Prevent Stale Product Updates
// ------------------------------------

if (productData.expectedVersion !== product.__v) {

  const error = new Error(
    "Product has changed since you opened the editor. Refresh the product and try again."
  );

  error.statusCode = 409;

  throw error;

}

  if (product.checkoutHolds > 0 &&
      ["stock", "variants", "hasVariants", "options"].some(key => productData[key] !== undefined)) {
    throw Object.assign(new Error("Stock is reserved for checkout. Retry after payment or expiry."), { statusCode: 409 });
  }

  // 3. Validate category if a new category is supplied

  if (productData.category !== undefined) {

    const category = await Category.findOne({
      _id: productData.category,
      isDeleted: false,
    }).select("_id");

    if (!category) {
      const error = new Error("Category not found");
      error.statusCode = 404;
      throw error;
    }

    product.category = productData.category;
  }


  // 4. Update basic product information

if (productData.variants !== undefined) {

  const normalize = (value) =>
    String(value).trim().toLowerCase();

  const getVariantKey = (attributes) => {

    return JSON.stringify(
      attributes
        .map((attribute) => ({
          name: normalize(attribute.name),
          value: normalize(attribute.value),
        }))
        .sort((a, b) => a.name.localeCompare(b.name))
    );

  };

  const existingVariants = new Map();

  product.variants.forEach((variant) => {

    const key = getVariantKey(variant.attributes);

    existingVariants.set(key, variant._id);

  });

  product.variants = productData.variants.map((variant) => {

    const key = getVariantKey(variant.attributes);

    return {
      _id: existingVariants.get(key) ||
        new mongoose.Types.ObjectId(),

      attributes: variant.attributes,
      price: variant.price,
      stock: variant.stock,
    };

  });

}

  if (productData.name !== undefined) {
    product.name = productData.name;
  }


  if (productData.description !== undefined) {
    product.description = productData.description;
  }

  if (productData.isPublished !== undefined) {
    product.isPublished = productData.isPublished;
  }


  // ------------------------------------
  // NEW: Update Product Discount
  // ------------------------------------

  if (productData.discountPercentage !== undefined) {
    product.discountPercentage =
      productData.discountPercentage;
  }


  // ------------------------------------
  // NEW: Update Product Highlights
  // ------------------------------------

  if (productData.highlights !== undefined) {
    product.highlights = productData.highlights;
  }


  // 5. Determine product type

  const nextHasVariants =
    productData.hasVariants ?? product.hasVariants;

  const isChangingProductType =
    nextHasVariants !== product.hasVariants;


  // ------------------------------------
  // Handle Simple Products
  // ------------------------------------

  if (!nextHasVariants) {

    // When converting a variable product into
    // a simple product, new price and stock are required.

    if (
      product.hasVariants &&
      (
        productData.price === undefined ||
        productData.stock === undefined
      )
    ) {

      const error = new Error(
        "Price and stock are required when converting to a simple product"
      );

      error.statusCode = 400;
      throw error;
    }


    // Simple products cannot contain options.

    if (productData.options?.length > 0) {

      const error = new Error(
        "Simple products cannot have variant options"
      );

      error.statusCode = 400;
      throw error;
    }


    // Simple products cannot contain variants.

    if (productData.variants?.length > 0) {

      const error = new Error(
        "Simple products cannot have variants"
      );

      error.statusCode = 400;
      throw error;
    }


    product.hasVariants = false;


    // Remove previous variant information.

    product.options = [];
    product.variants = [];


    // Update simple product price and stock.

    if (productData.price !== undefined) {
      product.price = productData.price;
    }

    if (productData.stock !== undefined) {
      product.stock = productData.stock;
    }

  }


  // ------------------------------------
  // Handle Variable Products
  // ------------------------------------

  else {

    // Variant products cannot have product-level
    // price or stock.

    if (
      productData.price !== undefined ||
      productData.stock !== undefined
    ) {

      const error = new Error(
        "Variable products must use variant-level prices and stock"
      );

      error.statusCode = 400;
      throw error;
    }


    // When converting a simple product into
    // a variable product, both options and variants
    // must be supplied.

    if (
      isChangingProductType &&
      (
        productData.options === undefined ||
        productData.variants === undefined
      )
    ) {

      const error = new Error(
        "Options and variants are required when converting to a variable product"
      );

      error.statusCode = 400;
      throw error;
    }


    product.hasVariants = true;


    // Clear simple product fields.

    product.price = undefined;
    product.stock = undefined;


    // Update options and variants only when supplied.

    if (productData.options !== undefined) {
      product.options = productData.options;
    }



  }


  // ------------------------------------
  // Handle Existing Image Removal
  // ------------------------------------

  const removeImages = [
    ...new Set(productData.removeImages || []),
  ];

  const existingPublicIds = new Set(
    product.images.map((image) => image.publicId)
  );


  // Prevent removal of images that don't belong
  // to this product.

  const invalidImageIds = removeImages.filter(
    (publicId) => !existingPublicIds.has(publicId)
  );

  if (invalidImageIds.length > 0) {

    const error = new Error(
      "One or more images do not belong to this product"
    );

    error.statusCode = 400;
    throw error;
  }


  // Calculate remaining images.

  const retainedImages = product.images.filter(
    (image) => !removeImages.includes(image.publicId)
  );


  // Maximum 8 images per product.

  if (retainedImages.length + imageBuffers.length > 8) {

    const error = new Error(
      "A product cannot have more than 8 images"
    );

    error.statusCode = 400;
    throw error;
  }


  // ------------------------------------
  // Upload New Images
  // ------------------------------------

  let uploadedImages = [];

  if (imageBuffers.length > 0) {

    uploadedImages = await uploadProductImages(
      imageBuffers,
      product._id
    );

  }


  // ------------------------------------
  // Save Updated Product
  // ------------------------------------

try {

  product.images = [
    ...retainedImages,
    ...uploadedImages,
  ];

  await product.save();

} catch (error) {

  // Remove newly uploaded images if
  // the database update fails.

  await Promise.allSettled(
    uploadedImages.map((image) =>
      deleteProductImage(image.publicId)
    )
  );


  // Handle concurrent product modifications.

  if (error instanceof mongoose.Error.VersionError) {

    const conflictError = new Error(
      "Product was modified by another operation. Refresh the product and try again."
    );

    conflictError.statusCode = 409;

    throw conflictError;

  }

  throw error;

}


  // ------------------------------------
  // Delete Removed Cloudinary Images
  // ------------------------------------

  if (removeImages.length > 0) {

    const deletionResults = await Promise.allSettled(
      removeImages.map((publicId) =>
        deleteProductImage(publicId)
      )
    );

    deletionResults.forEach((result, index) => {

      if (result.status === "rejected") {

        console.error(
          "Failed to delete Cloudinary image:",
          removeImages[index],
          result.reason
        );

      }

    });

  }


  return product;
};





// ------------------------------------
// Delete Product (Soft Delete)
// ------------------------------------

const deleteProduct = async (productId) => {

  // 1. Validate Product ID

  if (!/^[0-9a-fA-F]{24}$/.test(productId)) {
    const error = new Error("Invalid product ID");
    error.statusCode = 400;
    throw error;
  }


  // 2. Find the product and mark it as deleted.

  const product = await Product.findOne({
    _id: productId,
    isDeleted: false,
  });

  if (!product) {
    const error = new Error("Product not found");
    error.statusCode = 404;
    throw error;
  }


  // 3. Perform soft deletion.

  product.isDeleted = true;

  await product.save();

  return product;
};





// ------------------------------------
// Get Products (Customer)
// ------------------------------------


// ------------------------------------
// Get Products (Customer)
// ------------------------------------

const getCustomerProducts = async ({
  page,
  limit,
  search,
  category,
  minPrice,
  maxPrice,
  sortBy,
  sortOrder,
}) => {

  // 1. Only published and non-deleted products.

  const filter = {
    isPublished: true,
    isDeleted: false,
  };


  // 2. Search product name and description.

  if (search) {

    const escapedSearch = search.replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&"
    );

    filter.$or = [
      {
        name: {
          $regex: escapedSearch,
          $options: "i",
        },
      },
      {
        description: {
          $regex: escapedSearch,
          $options: "i",
        },
      },
    ];

  }


  // 3. Filter by category.

  if (category) {

    if (!mongoose.Types.ObjectId.isValid(category)) {

      const error = new Error("Invalid category ID");

      error.statusCode = 400;
      throw error;

    }

    filter.category =
      new mongoose.Types.ObjectId(category);

  }


  // 4. Validate price range.

  if (
    (
      minPrice !== undefined &&
      (!Number.isFinite(minPrice) || minPrice < 0)
    ) ||
    (
      maxPrice !== undefined &&
      (!Number.isFinite(maxPrice) || maxPrice < 0)
    )
  ) {

    const error = new Error("Invalid price range");

    error.statusCode = 400;
    throw error;

  }


  if (
    minPrice !== undefined &&
    maxPrice !== undefined &&
    minPrice > maxPrice
  ) {

    const error = new Error(
      "Minimum price cannot exceed maximum price"
    );

    error.statusCode = 400;
    throw error;

  }


  // 5. Calculate available variants.

  const pipeline = [

    {
      $match: filter,
    },

    {
      $addFields: {

        // Existing products without a discount
        // must default to zero.

        discountPercentage: {
          $ifNull: ["$discountPercentage", 0],
        },


        // Find all variants with available stock.

        _availableVariants: {
          $filter: {
            input: {
              $ifNull: ["$variants", []],
            },

            as: "variant",

            cond: {
              $gt: ["$$variant.stock", 0],
            },
          },
        },

      },
    },


// ------------------------------------
// 6. Calculate Availability and Original Price
// ------------------------------------

{
  $addFields: {

    isInStock: {

      $cond: [

        {
          $eq: ["$hasVariants", true],
        },

        {
          $gt: [
            { $size: "$_availableVariants" },
            0,
          ],
        },

        {
          $gt: [
            { $ifNull: ["$stock", 0] },
            0,
          ],
        },

      ],

    },


    originalListingPrice: {

      $cond: [

        {
          $eq: ["$hasVariants", true],
        },

        {

          $cond: [

            {
              $gt: [
                { $size: "$_availableVariants" },
                0,
              ],
            },

            {
              $min: "$_availableVariants.price",
            },

            {
              $min: "$variants.price",
            },

          ],

        },

        "$price",

      ],

    },

  },
},


// ------------------------------------
// 7. Calculate Discounted Listing Price
// ------------------------------------

{
  $addFields: {

    listingPrice: {

      $toDouble: {

        $divide: [

          {
            $floor: {

              $add: [

                {
                  $multiply: [

                    {
                      $toDecimal: "$originalListingPrice",
                    },

                    {
                      $subtract: [

                        100,

                        {
                          $toDecimal: "$discountPercentage",
                        },

                      ],
                    },

                  ],
                },

                {
                  $toDecimal: "0.5",
                },

              ],

            },

          },

          100,

        ],

      },

    },

  },
},

];



  // 8. Apply discounted price filtering.

  const priceFilter = {};


  if (minPrice !== undefined) {
    priceFilter.$gte = minPrice;
  }


  if (maxPrice !== undefined) {
    priceFilter.$lte = maxPrice;
  }


  if (Object.keys(priceFilter).length > 0) {

    pipeline.push({

      $match: {
        listingPrice: priceFilter,
      },

    });

  }


  // 9. Determine sorting.

  let sortStage;


  if (sortBy === "price") {

    sortStage = {

      listingPrice:
        sortOrder === "desc" ? -1 : 1,

      createdAt: -1,

      _id: 1,

    };

  } else if (sortBy === "name") {

    sortStage = {

      name:
        sortOrder === "desc" ? -1 : 1,

      createdAt: -1,

      _id: 1,

    };

  } else {

    // Default: newest products first.

    sortStage = {
      createdAt: -1,
      _id: 1,
    };

  }


  // 10. Calculate pagination.

  const skip = (page - 1) * limit;


  // 11. Join category information and paginate.

  pipeline.push(

    {
      $lookup: {

        from: Category.collection.name,

        localField: "category",

        foreignField: "_id",

        as: "category",

      },
    },

    {
      $unwind: "$category",
    },


    // Exclude deleted categories.

    {
      $match: {
        "category.isDeleted": false,
      },
    },


    {
      $facet: {

        products: [

          {
            $sort: sortStage,
          },

          {
            $skip: skip,
          },

          {
            $limit: limit,
          },


          // 12. Prepare the public response.

          {
            $project: {

              _id: 1,

              name: 1,

              description: 1,

              images: 1,

              hasVariants: 1,

              createdAt: 1,


              category: {

                _id: "$category._id",

                name: "$category.name",

                slug: "$category.slug",

              },


              // Product availability.

              availability: {

                $cond: [

                  "$isInStock",

                  "in_stock",

                  "out_of_stock",

                ],

              },


              // Original price before discount.

              originalPrice: {

                $cond: [

                  "$isInStock",

                  "$originalListingPrice",

                  null,

                ],

              },


              // Final price after discount.

              displayPrice: {

                $cond: [

                  "$isInStock",

                  "$listingPrice",

                  null,

                ],

              },


              discountPercentage: 1,

            },
          },

        ],


        pagination: [

          {
            $count: "totalProducts",
          },

        ],

      },
    }

  );


  // 13. Execute aggregation.

  const [result] = await Product.aggregate(pipeline)

    .collation({
      locale: "en",
      strength: 2,
    });


  const products = result?.products || [];


  const totalProducts =
    result?.pagination[0]?.totalProducts || 0;


  // 14. Return products and pagination.

  return {

    products,

    pagination: {

      currentPage: page,

      totalPages: Math.ceil(
        totalProducts / limit
      ),

      totalProducts,

      limit,

    },

  };
};



// ------------------------------------
// Format Public Product Images
// ------------------------------------

const formatPublicImages = (images = []) => {

  return images.map((image) => ({
    url: image.url,
  }));

};


// ------------------------------------
// Format Related Product
// ------------------------------------

const formatRelatedProduct = (product, category) => {

  const pricing = getProductPricing(product);

  return {

    _id: product._id,

    name: product.name,

    images: formatPublicImages(product.images),

    category,

    hasVariants: product.hasVariants,

    availability: pricing.availability,

    originalPrice: pricing.originalPrice,

    displayPrice: pricing.displayPrice,

    discountPercentage: pricing.discountPercentage,

  };

};


// ------------------------------------
// Get Product Details (Customer)
// ------------------------------------

const getCustomerProductById = async (productId) => {

  // 1. Validate product ID.

  if (!/^[0-9a-fA-F]{24}$/.test(productId)) {

    const error = new Error("Invalid product ID");

    error.statusCode = 400;

    throw error;

  }


  // ------------------------------------
  // 2. Find Published and Active Product
  // ------------------------------------

  const product = await Product.findOne({

    _id: productId,

    isPublished: true,

    isDeleted: false,

  })

    .select(
      "name description highlights category images hasVariants price stock discountPercentage options variants createdAt"
    )

    .populate({

      path: "category",

      match: {
        isDeleted: false,
      },

      select: "_id name slug",

    })

    .lean();


  // ------------------------------------
  // 3. Handle Unavailable Product
  // ------------------------------------

  if (!product || !product.category) {

    const error = new Error(
      "Product not found or unavailable"
    );

    error.statusCode = 404;

    throw error;

  }


  // ------------------------------------
  // 4. Calculate Product Pricing
  // ------------------------------------

  const pricing = getProductPricing(product);

  const discountPercentage =
    product.discountPercentage ?? 0;


  // ------------------------------------
  // 5. Format Product Variants
  // ------------------------------------

  const formattedVariants = product.hasVariants

    ? (product.variants || []).map((variant) => {

        const isInStock = variant.stock > 0;

        return {

          _id: variant._id,

          attributes: variant.attributes.map(
            (attribute) => ({

              name: attribute.name,

              value: attribute.value,

            })
          ),


          availability: isInStock

            ? "in_stock"

            : "out_of_stock",


          originalPrice: isInStock

            ? variant.price

            : null,


          displayPrice: isInStock

            ? calculateDiscountedPrice(
                variant.price,
                discountPercentage
              )

            : null,


          discountPercentage,

        };

      })

    : [];


  // ------------------------------------
  // 6. Format Product Category
  // ------------------------------------

  const category = {

    _id: product.category._id,

    name: product.category.name,

    slug: product.category.slug,

  };


  // ------------------------------------
  // 7. Find Related Products
  // ------------------------------------

  const relatedProducts = await Product.find({

    _id: {
      $ne: product._id,
    },

    category: product.category._id,

    isPublished: true,

    isDeleted: false,

  })

    .select(
      "name images hasVariants price stock discountPercentage variants"
    )

    .sort({

      createdAt: -1,

      _id: 1,

    })

    .limit(4)

    .lean();


  // ------------------------------------
  // 8. Format Related Products
  // ------------------------------------

  const formattedRelatedProducts =
    relatedProducts.map((relatedProduct) =>

      formatRelatedProduct(
        relatedProduct,
        category
      )

    );


  // ------------------------------------
  // 9. Prepare Public Product Response
  // ------------------------------------

  const productDetails = {

    _id: product._id,

    name: product.name,

    description: product.description ?? "",

    highlights: product.highlights ?? [],

    category,

    images: formatPublicImages(product.images),

    hasVariants: product.hasVariants,

    availability: pricing.availability,

    originalPrice: pricing.originalPrice,

    displayPrice: pricing.displayPrice,

    discountPercentage: pricing.discountPercentage,


    options: product.hasVariants

      ? (product.options || []).map((option) => ({

          name: option.name,

          values: option.values,

        }))

      : [],


    variants: formattedVariants,

    createdAt: product.createdAt,

  };


  // ------------------------------------
  // 10. Return Product Details
  // ------------------------------------

  return {

    product: productDetails,

    relatedProducts: formattedRelatedProducts,

  };

};





// ------------------------------------
// Exports
// ------------------------------------

module.exports = {
  createProduct,
  getProducts,
  updateProduct,
  deleteProduct,
  getCustomerProducts,
  getCustomerProductById,
};
