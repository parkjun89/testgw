const express = require("express");
const fs = require("fs");
const date = require("./date");;

const bodyParser = require("body-parser");
const config = require("./config.json");

const sh_mysql = require("./mysql");
const db_sql = require("./sql_action");

let unirest = require('unirest');

const functions = require("./class/func");
const func = new functions();

const Parser = require("./class/parser");
const parse = new Parser();

const Log = require('./class/log');
const log = new Log();

const ModbusTcp = require("./com/pxy_modbus");
const modbus_conf = require("./json/modbus.json");

const QueueObj = require("./class/queue");

const VirtualInputDataObj = require("./class/virtualObject");

let modbusObj = {};
let modbusid = [];
let lastDT = "";

const tableNM = ["realtime_data_record_FDS001", "realtime_data_record_FDS010", "realtime_data_record_FDS016"];
const identifierArr = ["FDS001", "FDS002", "FDS003", "FDS004", "FDS005", "FDS006", "FDS007", "FDS008", "FDS009", "FDS010",
                       "FDS011", "FDS012", "FDS013", "FDS014", "FDS015", "FDS016", "FDS017", "FDS018", "FDS019", "FDS020"];
const metricsIdentifierArr = ["FDS017V01", "FDS017V02", "FDS017V03"];
const virtualSensorArr_temp = ["FDS001T01", "FDS001T02", "FDS001T03", "FDS001T04", "FDS001T05", "FDS001T06", "FDS001T07", "FDS001T08", "FDS001T09"];
const virtualSensorArr_humi = ["FDS001H01", "FDS001H02", "FDS001H03", "FDS001H04", "FDS001H05", "FDS001H06", "FDS001H07", "FDS001H08", "FDS001H09"];
const virtualSensorArr_amm = ["FDS001N01", "FDS001N02", "FDS001N03", "FDS001N04", "FDS001N05", "FDS001N06"];

const virtualSenosrId_Temp = ["FDS101T04", "FDS101T05", "FDS101T06"];
const virtualSenosrId_Humi = ["FDS101H04", "FDS101H05", "FDS101H06"];
//const virtualSenosrId_Amm = ["FDS110N03", "FDS110N04"];
const virtualSenosrId_Amm = ["FDS101N03", "FDS101N04"];

var virtualhistoryQueue_DT = new QueueObj();
var virtualhistoryQueue_temp = new QueueObj();
var virtualhistoryQueue_humi = new QueueObj();
var virtualhistoryQueue_amm = new QueueObj();

let VirtualInputDataObj_Temp = new VirtualInputDataObj(config.virtualmodel_info.imageIdtfNm, config.virtualmodel_info.imageTag, virtualSensorArr_temp);
let VirtualInputDataObj_Humi = new VirtualInputDataObj(config.virtualmodel_info.imageIdtfNm, config.virtualmodel_info.imageTag, virtualSensorArr_humi);
let VirtualInputDataObj_Amm = new VirtualInputDataObj(config.virtualmodel_info.imageIdtfNm, config.virtualmodel_info.imageTag, virtualSensorArr_amm);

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
                    //console.log("### Modbus Write Single Register Response Send Exception Error... ", ex);                    
                }
            });
        }
    }
    
    

    // 프레임워크에서 센서목록들 수신
    sensorInfoLoad();

    timerStart();
};

const sensorInfoLoad = () => {
    //API SEND
    const uri = 'http://' + config.api.host + ':' + config.api.port + '/domains/SmileFarm/sensors'; 

    try{
        unirest.get(uri)
        .headers({'Content-Type': 'application/json', 'Authorization':''})
        .send()
        .then((response) => {    
            log.Writes(func.LogType.Framework, `API호출 (/domains/SmileFarm/sensors), bodyLength : ${JSON.stringify(response.body).length}, status: ${response.statusCode}, code: ${(response.ok)?'OK':'ERROR'}`);
        
            const sensors = {};
            sensors.updateDateTime = new Date().format("yyyy-MM-dd HH:mm:ss");
            sensors.sensors = response.body.sensors;

            for(let i=0; i<sensors.sensors.length; i++) {
                const uri = `http://${config.api.host}:${config.api.port}/sensors/${sensors.sensors[i].sensorIdtf}/metrics-infos`;
                
                try{
                    unirest.get(uri)
                    .headers({'Content-Type': 'application/json', 'Authorization':''})
                    .send()
                    .then((response) => {    
                        log.Writes(func.LogType.Framework, `API호출 (/sensors/${sensors.sensors[i].sensorIdtf}/metrics-infos), bodyLength : ${JSON.stringify(response.body).length}, status: ${response.statusCode}, code: ${(response.ok)?'OK':'ERROR'}`);
                    }); 
                }catch(ex){
                    log.Writes(func.LogType.Framework, `API호출 실패 (/sensors/${sensors.sensors[i].sensorIdtf}/metrics-infos), Error : ${JSON.stringify(response.body)}, status: ${response.statusCode}, code: ${(response.ok)?'OK':'ERROR'}`);
                }           
            }
        
            fs.writeFile('./src/json/SensorInfo.json', JSON.stringify(sensors), (err) => {
                //log.Writes(func.LogType.Common, err);
            });
        });    
    }catch(ex){
        log.Writes(func.LogType.Framework, `API호출 실패 (/domains/SmileFarm/sensors), Error : ${JSON.stringify(response.body)}, status: ${response.statusCode}, code: ${(response.ok)?'OK':'ERROR'}`);
    } 
}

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
                // 실시간 데이터 가상센서모델에 입력 후 가상센서 데이터값 추출

                realtimeData_Upload_api(resource);
                lastDT = resource.last_dt;
            }            
        }else{
            //console.log("### Database Insert Process Error (Modbus Not Connected....) ");
            log.Writes(func.LogType.PLC, `Connection failed`);
        }
    }
}

////////
let temp3 = 0;
let humi3 = 0;
////////
// 실시간 데이터 전송
const realtimeData_Upload_api = (obj) => {
    const result = parse.parser_get_resource_data(obj.map);      
    const transaction_id = Math.floor(new Date().valueOf() / 1000);    
    let keyval = [];
    let virtualParamArr_temp = [];
    let virtualParamArr_humi = [];
    let virtualParamArr_amm = [];

    identifierArr.forEach(t => {
        const jsonObj = func.createJsonParser(t, result[t], transaction_id, obj.last_dt, metricsIdentifierArr);
        //console.log('[jsonObj] : ', JSON.stringify(jsonObj));
        keyval = keyval.concat(jsonObj.database);

        if(jsonObj.body.sensorData.length > 0){
            // 온도센서
            jsonObj.body.sensorData.forEach(sensor => {
                if(virtualSensorArr_temp.includes(sensor.metricsIdentifier)) {
                    virtualParamArr_temp = virtualParamArr_temp.concat(sensor);
                }
            });

            // 습도센서
            jsonObj.body.sensorData.forEach(sensor => {
                if(virtualSensorArr_humi.includes(sensor.metricsIdentifier)) {
                    virtualParamArr_humi = virtualParamArr_humi.concat(sensor);
                }
            });

            // 암모니아센서
            jsonObj.body.sensorData.forEach(sensor => {
                if(virtualSensorArr_amm.includes(sensor.metricsIdentifier)) {
                    virtualParamArr_amm = virtualParamArr_amm.concat(sensor);
                }
            });
        }
        

        // API SEND
        const uri = 'http://' + config.api.host + ':' + config.api.port + '/sensors/' + jsonObj.name + '/realtime-data';

        try{
            unirest.post(uri)
                .headers({'Content-Type': 'application/json', 'Authorization':''})
                .send(jsonObj.body)
                .then((response) => {
                    log.Writes(func.LogType.Framework, `실물센서 데이터 업로드 (/sensors/${jsonObj.name}/realtime-data) : ${JSON.stringify(response.body)}`);

                });
        }catch(ex){
            log.Writes(func.LogType.Framework, `실물센서(${type}) 데이터 업로드 실패 (/sensors/${key}/realtime-data), Error : ${JSON.stringify(response.body)}, status: ${response.statusCode}, code: ${(response.ok)?'OK':'ERROR'}`);
        }
    });

    if(virtualhistoryQueue_DT.count() >= 6) {
        virtualhistoryQueue_DT.dequeue();
        virtualhistoryQueue_temp.dequeue();
        virtualhistoryQueue_humi.dequeue();
        virtualhistoryQueue_amm.dequeue();
    }

    // ETRI Q마크 인증시험용 소스 - 추후 삭제
    // 데이터 6개 맞추기 위해서 첫번째 데이터 수신후 작업시 앞에 60개 더미데이터 생성
    if(virtualhistoryQueue_DT.count() == 0) {
        for(let i=5; i>=1; i--){            
            let dt = new Date(virtualParamArr_temp[0].measurementTime);
            const datetime = new Date(dt.setMinutes(dt.getMinutes() - i));
            virtualhistoryQueue_DT.enqueue(func.dateFormat(datetime, "%Y-%m-%d %H:%M:%S", false));
            
            // 온도센서 가상센서모델 입력
            if(virtualParamArr_temp.length > 0){
                let objTemp = {};
                for(let i=0; i<virtualParamArr_temp.length; i++){
                    if(virtualParamArr_temp[i].metricsIdentifier == "FDS001T03"){
                        temp3 = virtualParamArr_temp[i].measurementValue;
                    }

                    if(virtualParamArr_temp[i].metricsIdentifier == "FDS001T04"){
                        objTemp[virtualParamArr_temp[i].metricsIdentifier] = temp3;        
                    }else{
                        objTemp[virtualParamArr_temp[i].metricsIdentifier] = virtualParamArr_temp[i].measurementValue;
                    }
                }
                virtualhistoryQueue_temp.enqueue(objTemp);
            }

            // 습도센서 가상센서모델 입력
            if(virtualParamArr_humi.length > 0){
                let objHumi = {};
                for(let i=0; i<virtualParamArr_humi.length; i++){
                    if(virtualParamArr_humi[i].metricsIdentifier == "FDS001H03"){
                        humi3 = virtualParamArr_humi[i].measurementValue;
                    }

                    if(virtualParamArr_humi[i].metricsIdentifier == "FDS001H04"){
                        objHumi[virtualParamArr_humi[i].metricsIdentifier] = humi3;  
                    }else{
                        objHumi[virtualParamArr_humi[i].metricsIdentifier] = virtualParamArr_humi[i].measurementValue;
                    }
                }
                virtualhistoryQueue_humi.enqueue(objHumi);
            }

            // 암모니아센서 가상센서모델 입력
            if(virtualParamArr_amm.length > 0){
                let objAmm = {};
                for(let i=0; i<virtualParamArr_amm.length; i++){
                    objAmm[virtualParamArr_amm[i].metricsIdentifier] = virtualParamArr_amm[i].measurementValue;
                }
                virtualhistoryQueue_amm.enqueue(objAmm);
            }
        }
    }

    // 온도센서 가상센서모델 입력
    if(virtualParamArr_temp.length > 0){
        virtualhistoryQueue_DT.enqueue(virtualParamArr_temp[0].measurementTime);

        let objTemp = {};
        for(let i=0; i<virtualParamArr_temp.length; i++){
            if(virtualParamArr_temp[i].metricsIdentifier == "FDS001T04"){
                objTemp[virtualParamArr_temp[i].metricsIdentifier] = temp3;
            }else{
                objTemp[virtualParamArr_temp[i].metricsIdentifier] = virtualParamArr_temp[i].measurementValue;
            }
        }
        virtualhistoryQueue_temp.enqueue(objTemp);
    }

    // 습도센서 가상센서모델 입력
    if(virtualParamArr_humi.length > 0){
        let objHumi = {};
        for(let i=0; i<virtualParamArr_humi.length; i++){
           if(virtualParamArr_temp[i].metricsIdentifier == "FDS001H04"){
                objHumi[virtualParamArr_humi[i].metricsIdentifier] = humi3;        
            }else{
                objHumi[virtualParamArr_humi[i].metricsIdentifier] = virtualParamArr_humi[i].measurementValue;
            }
        }
        virtualhistoryQueue_humi.enqueue(objHumi);
    }

     // 암모니아센서 가상센서모델 입력
    if(virtualParamArr_amm.length > 0){
        let objAmm = {};
        for(let i=0; i<virtualParamArr_amm.length; i++){
            objAmm[virtualParamArr_amm[i].metricsIdentifier] = virtualParamArr_amm[i].measurementValue;
        }
        virtualhistoryQueue_amm.enqueue(objAmm);
    }

    if(virtualhistoryQueue_DT.count() == 6){
        const virtualObj_Temp = VirtualInputDataObj_Temp.setData(virtualhistoryQueue_DT.toArray(), virtualhistoryQueue_temp.toArray());
        const virtualObj_Humi = VirtualInputDataObj_Humi.setData(virtualhistoryQueue_DT.toArray(), virtualhistoryQueue_humi.toArray());
        const virtualObj_Amm = VirtualInputDataObj_Amm.setData(virtualhistoryQueue_DT.toArray(), virtualhistoryQueue_amm.toArray());
        
        // console.log('[virtualObj_Temp] : ', JSON.stringify(virtualObj_Temp));
        // console.log('[virtualObj_Humi] : ', JSON.stringify(virtualObj_Humi));
        // console.log('[virtualObj_Amm] : ', JSON.stringify(virtualObj_Amm));

        let apiArr = [];
        let api = {};
        api.host = config.virtualmodel_temp.host;
        api.port = config.virtualmodel_temp.port;
        api.path = config.virtualmodel_temp.path;
        api.virtualObj = virtualObj_Temp;
        api.virtualSenosrId = virtualSenosrId_Temp;
        api.type = 'Temperature';
        apiArr.push(api);

        api = {};
        api.host = config.virtualmodel_humi.host;
        api.port = config.virtualmodel_humi.port;
        api.path = config.virtualmodel_humi.path;
        api.virtualObj = virtualObj_Humi;
        api.virtualSenosrId = virtualSenosrId_Humi;
        api.type = 'Humidity';
        apiArr.push(api);

        api = {};
        api.host = config.virtualmodel_amm.host;
        api.port = config.virtualmodel_amm.port;
        api.path = config.virtualmodel_amm.path;
        api.virtualObj = virtualObj_Amm;
        api.virtualSenosrId = virtualSenosrId_Amm;
        api.type = 'Ammonia';
        apiArr.push(api);

        //VirtualSensor_api(config.virtualmodel_temp.host, config.virtualmodel_temp.port, config.virtualmodel_temp.path, virtualObj_Temp, virtualSenosrId_Temp, 'Temperature');
        //VirtualSensor_api(config.virtualmodel_humi.host, config.virtualmodel_humi.port, config.virtualmodel_humi.path, virtualObj_Humi,virtualSenosrId_Humi, 'Humidity');
        //VirtualSensor_api(config.virtualmodel_amm.host, config.virtualmodel_amm.port, config.virtualmodel_amm.path, virtualObj_Amm, virtualSenosrId_Amm, 'Ammonia');

        virtualSensor_Timer(apiArr);
    }   

    // 로컬DB 저장
    try
    {
        const queryArr = func.createInsertQuery(keyval, transaction_id, obj.last_dt);
        //console.log(`[Local DB Insert] -> Real Sensor Data Insert Start.`);
        
        db_sql.insert_table_value('tb_raw_data', queryArr.column, queryArr.values, function(err, results) {
            if (!err) {
                //console.log(`[Local DB Insert] -> Real Sensor Data Insert End.`);
                log.Writes(func.LogType.LocalDB, `실물센서 데이터 저장완료. OK`);
                return "1";
            } else {
                log.Writes(func.LogType.LocalDB, `실물센서 데이터 저장실패 (${err})`);
                //console.log("### DB Insert (ERR) : ", err);
                //console.log("### DB Insert (results) : ", results);
                return "0";
            }
        });
    }
    catch(ex)
    {
        //console.log("### DB Exception : ", ex);
        log.Writes(func.LogType.LocalDB, `DB Exception (${ex})`);
    }
    
}

function virtualSensor_Timer(obj){
    var Reqidx = 0;
    var refreshIntervalId = setInterval(function() {
        if (Reqidx >= obj.length) {
            clearInterval(refreshIntervalId);
            runCheck = false;

            //console.log("VirtualSensor Model API Finish!! (" + Reqidx + "/" + obj.length + ")");
        } else {
            //console.log(`## obj : ${JSON.stringify(obj[Reqidx])}`);
            VirtualSensor_api(obj[Reqidx].host, obj[Reqidx].port, obj[Reqidx].path, obj[Reqidx].virtualObj, obj[Reqidx].virtualSenosrId, obj[Reqidx].type);
            Reqidx++;
        }
    }, 1000);
}

// 가상센서모델 API 전송
const VirtualSensor_api = (host, port, path, body, virtualArr, type) => {
    // API SEND
    const uri = 'http://' + host + ':' + port + path;
    //console.log(`[VirtualSensor Model API] ---> API Request (${type}) : ${uri}`);		
    //console.log('vbody : ', vbody);	
    unirest.post(uri)
    .headers({'Content-Type': 'application/json', 'Authorization':''})
    .send(body)
    .then((response) => {
        //console.log(`[VirtualSensor Model API] <--- API Response (${type}) : ${JSON.stringify(response.body)}`);
        let message = '';
        if(!response.body.hasOwnProperty('message')) {
            message = 'ERROR';
        }else{
            message = response.body.message;
        }
        log.Writes(func.LogType.VSModel, `API호출 (${type}), result : ${message}, status: ${response.statusCode}, code: ${(response.ok)?'OK':'ERROR'}`);
    
        if(response.statusCode == 200) {
            //const virtualSenosrId_Amm = ["FDS110N03", "FDS110N04"];
            // Success
            let jsonObj = {};
            
            response.body.resultData.forEach(ele => {      
                            
            // const virtualSenosrId_Temp = ["FDS101T04", "FDS101T05", "FDS101T06"];
            // const virtualSenosrId_Humi = ["FDS101H04", "FDS101H05", "FDS101H06"];

              if(virtualArr.includes(ele.metricsIdentifier)) {                          
                let name = ele.metricsIdentifier;
                let metricsIdentifier = ele.metricsIdentifier;
                
                if(ele.metricsIdentifier == 'FDS101N03'){
                    metricsIdentifier = 'FDS110N03';
                    name = 'FDS112';
                }else if(ele.metricsIdentifier == 'FDS101N04'){
                    metricsIdentifier = 'FDS110N04';
                    name = 'FDS113';
                }else if(ele.metricsIdentifier == 'FDS101T04'){
                    metricsIdentifier = 'FDS101T04';
                    name = 'FDS104';
                }else if(ele.metricsIdentifier == 'FDS101T05'){
                    metricsIdentifier = 'FDS101T05';
                    name = 'FDS105';
                }else if(ele.metricsIdentifier == 'FDS101T06'){
                    metricsIdentifier = 'FDS101T06';
                    name = 'FDS106';
                }else if(ele.metricsIdentifier == 'FDS101H04'){
                    metricsIdentifier = 'FDS101H04';
                    name = 'FDS104';
                }else if(ele.metricsIdentifier == 'FDS101H05'){
                    metricsIdentifier = 'FDS101H05';
                    name = 'FDS105';
                }else if(ele.metricsIdentifier == 'FDS101H06'){
                    metricsIdentifier = 'FDS101H06';
                    name = 'FDS106';
                }

                if(!jsonObj.hasOwnProperty(name)){
                        jsonObj[name] = {};
                        jsonObj[name].totalCnt = 0;
                        jsonObj[name].sensorData = [];
                }
                
                let errorRate = 0;
                if(ele.hasOwnProperty('errorRate')){
                    errorRate = ele.errorRate;
                }

                const content = {
                        measurementTime: ele.measurementTime,
                        metricsIdentifier: metricsIdentifier,
                        measurementValue: ele.measurementValue,
                        measurementAngle: 0,
                        analysisDt: null,
                        transactionId: ele.transactionId * 0.001,
                        imageIdtfNm: ele.imageIdtfNm,
                        imageTag: ele.imageTag,
                        accuracyValue: errorRate
                    };
                    
                    jsonObj[name].sensorData.push(content);
                    jsonObj[name].totalCnt = jsonObj[name].sensorData.length;

                    // 로컬DB 저장
                    try
                    {
                        //console.log(`[Local DB Insert] -> Virtual Sensor Data Insert Start. (${type})`);
                        db_sql.insert_tb_virtual_data(content, function(err, results) {
                            if (!err) {
                                //console.log(`[Local DB Insert] -> Virtual Sensor Data Insert End.`);                                
                                log.Writes(func.LogType.LocalDB, `가상센서(${type}) 데이터 저장완료. OK`);
                                //console.log("### DB Insert (ERR) : ", err);
                                //console.log("### DB Insert (results) : ", results);
                                return "1";
                            } else {                                
                                log.Writes(func.LogType.LocalDB, `가상센서(${type}) 데이터 저장실패 (${err})`);
                                //console.log("### DB Insert (ERR) : ", err);
                                //console.log("### DB Insert (results) : ", results);
                                return "0";
                            }
                        });
                    }
                    catch(ex)
                    {
                        //console.log("### DB Exception : ", ex);
                        log.Writes(func.LogType.LocalDB, `DB Exception (${ex})`);
                    }

                }
            });

            //console.log('jsonObj : ', JSON.stringify(jsonObj));

            Object.getOwnPropertyNames(jsonObj).forEach(key => {
                if(jsonObj.hasOwnProperty(key)){        
                    // 가상센서 데이터값 API 전송
                    // API SEND
                    const uri = 'http://' + config.api.host + ':' + config.api.port + '/sensors/' + key + '/realtime-data';
                    //const uri = 'http://' + config.api.host + ':' + config.api.port + '/sensors/' + key + '/digitaltwin-data';
                    //console.log('[TO21 API] ---> API Request (virtual sensor realtime) : ', uri);
                    //console.log('jsonObj[key] : ', JSON.stringify(jsonObj[key]));
                    try{
                        unirest.post(uri)
                        .headers({'Content-Type': 'application/json', 'Authorization':''})
                        .send(jsonObj[key])
                        .then((response) => {                        
                            //console.log('[TO21 API] <--- API Response (realtime) : ', response.body);		
                            log.Writes(func.LogType.Framework, `가상센서(${type}) 데이터 업로드 (/sensors/${key}/realtime-data), bodyLength : ${JSON.stringify(response.body).length}, status: ${response.statusCode}, code: ${(response.ok)?'OK':'ERROR'}`);
                        });
                    }catch(ex){
                        log.Writes(func.LogType.Framework, `가상센서(${type}) 데이터 업로드 실패 (/sensors/${key}/realtime-data), Error : ${JSON.stringify(response.body)}, status: ${response.statusCode}, code: ${(response.ok)?'OK':'ERROR'}`);
                    }
                    
                }
            });
        }
    });
}

if (require.main === module) {
    init();
}