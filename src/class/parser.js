const functions = require("./func");
const func = new functions();

class Parser {
    /**************************************/
    /***      Modbus Register Parser    ***/
    /**************************************/
    parser_get_resource_data(obj) {
        let result = {};
        
        for(let idx = 0; idx < obj.length; idx++){ 
          if(obj[idx].use == "true"){
            if(result[obj[idx].identifier] == null )  result[obj[idx].identifier] = [];
          
            result[obj[idx].identifier].push(obj[idx]);
          }          
        }       
        //console.log("### result : ",JSON.stringify(result));

        return result;
    }

    parser_resource_mapping(obj, modbusid) {
        let result = {};
        let resource = [];

        // ModbusObject Check
        let idx = 0;
        for (let modbus_idx = 0; modbus_idx < modbusid.length; modbus_idx++) {

            if (obj[modbusid[modbus_idx]].isConnectState) {
                const mobj = obj[modbusid[modbus_idx]].DataMapLoad();
                for (let req_idx = 0; req_idx < mobj.length; req_idx++) {                    
                    result.last_dt = mobj[req_idx].last_dt;		

                    for (let map_idx = 0; map_idx < mobj[req_idx].map.length; map_idx++) {
                        resource[idx++] = {
                            register: mobj[req_idx].map[map_idx].register,
                            resourceid: mobj[req_idx].map[map_idx].resourceid,
                            path: mobj[req_idx].map[map_idx].path,
                            identifier: mobj[req_idx].map[map_idx].identifier,
                            column: mobj[req_idx].map[map_idx].column,
                            table: mobj[req_idx].map[map_idx].table,
                            metrics_info_id: mobj[req_idx].map[map_idx].metrics_info_id,
                            sensor_id: mobj[req_idx].map[map_idx].sensor_id,
                            domain_id: mobj[req_idx].map[map_idx].domain_id,
                            format: mobj[req_idx].map[map_idx].format,
                            value: mobj[req_idx].map[map_idx].value,
                            scale: mobj[req_idx].map[map_idx].scale,
                            use: mobj[req_idx].map[map_idx].use
                        }
                    }
                }
            }
        }

        result.map = resource;

        return result;
    }

}

module.exports = Parser;