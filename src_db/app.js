const express = require("express");

const bodyParser = require("body-parser");
const config = require("./config.json");

const sh_mysql = require("./mysql");
const db_sql = require("./sql_action");

const functions = require("./class/func");
const func = new functions();

const Parser = require("./class/parser");
const parse = new Parser();

const ModbusTcp = require("./com/pxy_modbus");
const modbus_conf = require("./json/modbus.json");

let modbusObj = {};
let modbusid = [];
let lastDT = "";

const tableNM = ["realtime_data_record_FDS001", "realtime_data_record_FDS010", "realtime_data_record_FDS016"];

const app = express();

sh_mysql.connect(
    config.database.dbhost,
    config.database.dbport,
    config.database.dbid,
    config.database.dbpass,
    config.database.dbname,
    function(rsc) {
        if (rsc == "1") {
            console.log("DB Connection SUCCESS!");
        }
    }
);

const init = () => {
    var _id = 0;
    for (var idx = 0; idx < modbus_conf.modbus.length; idx++) {
        if (modbus_conf.modbus[idx].use == "true") {
            modbusObj[modbus_conf.modbus[idx].id] = new ModbusTcp(
                modbus_conf.modbus[idx]
            );
            modbusid[_id++] = modbus_conf.modbus[idx].id;

            // event modbus
            modbusObj[modbus_conf.modbus[idx].id].modbus_event.on("modbus_writesingle_response", (obj) => {
                try {

                } catch (ex) {
                    console.log("### oneM2M Modbus Write Single Register Response Send Exception Error... ", ex);
                }
            });
        }
    }

    timerStart();
};

const timerStart = () => {
    setInterval(() => {
        update();
    }, config.timer.interval);
}

const update = () => {
    if (!func.isEmptyObject(modbusObj)) {            
        if(modbusObj["PANNEL_1"].isConnectState) {
            const resource = parse.parser_resource_mapping(modbusObj, modbusid);     
            if(lastDT != resource.last_dt) {
                dataProcessing(resource);
                lastDT = resource.last_dt;
            }            
        }else{
            console.log("### Database Insert Process Error (Modbus Not Connected....) ");
        }
    }
}

const dataProcessing = (obj) => {
    const result = parse.parser_get_resource_data(obj.map);    
    const transaction_id = Math.floor(new Date().valueOf() / 1000);    
    const queryArr = func.createInsertQuery(tableNM, result, transaction_id, obj.last_dt);
    
    queryArr.forEach(val => {
        db_sql.insert_table_value(val.table, val.column, val.value, function(err, results) {
            if (!err) {
                //console.log("### DB Insert (ERR) : ", err);
                //console.log("### DB Insert (results) : ", results);
                return "1";
            } else {
                console.log("### DB Insert (ERR) : ", err);
                console.log("### DB Insert (results) : ", results);
                return "0";
            }
        });
    });  
}

if (require.main === module) {
    init();
}