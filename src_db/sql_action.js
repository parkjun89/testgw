/**
 * Modified by PARK J. 2016.12.  ~
 */

var util = require("util");

var db = require("./mysql");

exports.select_data_info = function(callback) {
  var sql = util.format("select * from TB_ORG_BOILER");
  db.getResult(sql, "", function(err, results) {
    callback(err, results);
  });
};

exports.insert_table_value = function(table, colmns, values, callback
) {
  console.time("insert_table_value");
  const query = `INSERT INTO ${table} ${colmns} values ${values};`;

  var sql = query;

  db.getResult(sql, "", function(err, results) {
    console.timeEnd("insert_table_value");
    callback(err, results);
  });
};
