const { validate } = require("../../validators/sales.validator");
const { report, paginate } = require("../../services/sales.service");
const { fail } = require("../../config/checkout");
module.exports = (format) => async (req, res) => {
  res.set("Cache-Control", "private, no-store");
  const options = validate(req.query);
  const data = await report(options);
  if (format === "report" || format === "transactions") {
    const page = paginate(data, options.q);
    const { count, rows, limit } = page;
    return res.json(
      format === "report" ? page : { count, rows, limit, page: page.page },
    );
  }
  if (data.rows.length > 3000)
    fail(
      "Export limit is 3,000 transactions. Narrow the range or filters.",
      422,
    );
  const { from, to } = data.period;
  const bytes = await require("../../services/salesExport.service")[format](
    data,
    options.q,
  );
  res
    .attachment("KIWO-MEN-Sales-Report-" + from + "-to-" + to + "." + format)
    .send(Buffer.from(bytes));
};
