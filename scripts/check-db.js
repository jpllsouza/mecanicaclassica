require("dotenv").config();

const db = require("../api/_db");
const makesHandler = require("../api/makes");
const modelsHandler = require("../api/models");
const trimsHandler = require("../api/trims");
const specsHandler = require("../api/specs");

async function callApi(handler, query = {}) {
  const response = {
    statusCode: 200,
    payload: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(value) {
      this.payload = value;
      return this;
    }
  };

  await handler({ method: "GET", query }, response);
  return response;
}

async function main() {
  const summary = await db.query(`
    SELECT
      (SELECT count(*) FROM makes) AS makes,
      (SELECT count(*) FROM models) AS models,
      (SELECT count(*) FROM trims) AS trims,
      (SELECT count(*) FROM specs) AS specs,
      (SELECT count(*) FROM trims t LEFT JOIN specs s ON s.trim_id = t.id WHERE s.id IS NULL) AS trims_without_specs,
      (SELECT count(*) FROM specs s LEFT JOIN trims t ON t.id = s.trim_id WHERE t.id IS NULL) AS orphan_specs
  `);

  const omega = await db.query(`
    SELECT ma.id AS make_id, mo.id AS model_id, mo.name AS model, t.id AS trim_id,
           t.year, t.name AS trim, s.engine_cc, s.power_cv, s.rod_length_mm
    FROM makes ma
    JOIN models mo ON mo.make_id = ma.id
    JOIN trims t ON t.model_id = mo.id
    JOIN specs s ON s.trim_id = t.id
    WHERE ma.name = 'Chevrolet' AND mo.name = 'Omega'
    ORDER BY t.year
  `);

  const makes = await callApi(makesHandler);
  const chevrolet = makes.payload.find((make) => make.name === "Chevrolet");
  const models = await callApi(modelsHandler, { make_id: String(chevrolet.id) });
  const omegaModel = models.payload.find((model) => model.name === "Omega");
  const trims = await callApi(trimsHandler, { model_id: String(omegaModel.id) });
  const omegaTrim = trims.payload.find((trim) => trim.name === "CD 4.1" && trim.year === 1995);
  const specs = await callApi(specsHandler, { trim_id: String(omegaTrim.id) });

  console.log(JSON.stringify({
    summary: summary.rows[0],
    omega: omega.rows,
    api_contract: {
      makes_status: makes.statusCode,
      models_status: models.statusCode,
      trims_status: trims.statusCode,
      specs_status: specs.statusCode,
      omega_spec: {
        trim_id: specs.payload.id,
        engine_cc: specs.payload.engine_cc,
        power_cv: specs.payload.power_cv,
        rod_length_mm: specs.payload.rod_length_mm
      }
    }
  }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
