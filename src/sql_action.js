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

exports.insert_table_value = function(table, colmns, values, callback) {
  const query = `INSERT INTO ${table} ${colmns} values ${values};`;

  var sql = query;

  db.getResult(sql, "", function(err, results) {
    //console.log(`insert_table_value -- SUCCESS`);
    callback(err, results);
  });
};

exports.insert_tb_virtual_data = function(obj, callback) {
  let query = `INSERT INTO tb_virtual_data (measurementTime, transactionId, metricsIdentifier, measurementValue, errorRate, imageIdtfNm, imageTag, regDate) `;
  query += `values ('${obj.measurementTime}', '${obj.transactionId}', '${obj.metricsIdentifier}', ${obj.measurementValue}, ${obj.accuracyValue}, '${obj.imageIdtfNm}', '${obj.imageTag}', now());`;
  var sql = query;
  //console.log(`insert_tb_virtual_data query : ${query}`);
  db.getResult(sql, "", function(err, results) {
    //console.log(`insert_tb_virtual_data -- SUCCESS`);
    callback(err, results);
  });
};