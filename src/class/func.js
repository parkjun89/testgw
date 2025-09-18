class Func {    
    // ReceiveData SP Filltering
    dataCheckToArray(val) {
        var obj = "";
        var check_sp = false;
        for (var i = 0; i < val.length; i++) {
            if (val.charCodeAt(i) != 0x20) {
                obj += val[i];
                check_sp = false;
            } else {
                if (check_sp == false) {
                    obj += " ";
                    check_sp = true;
                }
            }
        }

        const arr = obj.replace(/\r/gi, "").split(" ");

        var m_arr = [];
        var idx = 0;
        for (var i = 0; i < arr.length; i++) {
            if (arr[i] != "") {
                m_arr[idx] = arr[i];
                idx++;
            }
        }

        return m_arr;
    }

    hex16(val) {
        val &= 0xffff;
        var hex = val.toString(16).toUpperCase();
        return Buffer.from(("0000" + hex).slice(-4), "hex");
    }

    UINT8_TO_UINT16(high, low) {
        return ((high << 8) & 0xff00) | (low & 0x00ff);
    }

    swap16(val) {
        var data = ((val & 0xff) << 8) | ((val >> 8) & 0xff);

        if ((data & 0x8000) > 0) {
            data = data - 0x10000;
        }

        return data;
    }

    byteToInt8(buf) {
        return buf.readUInt8(0);
    }

    byteToInt16(buf) {
        buf = buf.readUInt16BE(0);

        if ((buf & 0x8000) > 0) {
            buf = buf - 0x8000;
            buf = buf * -1;
        } else {}

        return buf;
    }

    byteToInt32(buf) {
        return buf.readInt32BE(0);
    }

    byteToFloat32(buf) {
        var view = new DataView(new ArrayBuffer(4));

        buf.forEach(function(b, i) {
            view.setUint8(i, b);
        });

        return view.getFloat32(0);
    }

    roundNumber(num, scale) {
        if (!("" + num).includes("e")) {
            return +(Math.round(num + "e+" + scale) + "e-" + scale);
        } else {
            var arr = ("" + num).split("e");
            var sig = "";
            if (+arr[1] + scale > 0) {
                sig = "+";
            }
            return +(
                Math.round(+arr[0] + "e" + sig + (+arr[1] + scale)) +
                "e-" +
                scale
            );
        }
    }

    getInt16toBitArray(val) {
        var base2_ = (val).toString(2).split("").reverse().join("");
        var baseL_ = new Array(17 - base2_.length).join("0");
        var base2 = base2_ + baseL_;
        return base2.split("");
    }

    getInt32toBitArray(val) {
        var base2_ = (val).toString(2).split("").reverse().join("");
        var baseL_ = new Array(33 - base2_.length).join("0");
        var base2 = base2_ + baseL_;
        return base2.split("");
    }

    isEmptyObject(param) {
        return Object.keys(param).length === 0 && param.constructor === Object;
    }

    object_filter(data, key, value) {
        var ret = null;
        data.forEach((element) => {
            if (element[key] == value) {
                ret = element;
            }
        });
        return ret;
    }

    dateFormat (date, fstr, utc, lte) {
		utc = utc ? 'getUTC' : 'get';
		return fstr.replace (/%[YmdHMS]/g, function (m) {
		  switch (m) {
		  case '%Y': return date[utc + 'FullYear'] (); // no leading zeros required
		  case '%m': m = 1 + date[utc + 'Month'] (); break;
		  case '%d': m = date[utc + 'Date'] (); break;
		  case '%H': m = date[utc + 'Hours'] (); break;
		  case '%M': m = date[utc + 'Minutes'] (); break;
		  case '%S': m = date[utc + 'Seconds'] (); break;
		  default: return m.slice (1); // unknown code, remove %
		  }
		  // add leading zero if required
		  return ('0' + m).slice (-2);
		});
	}

    getRPM = (voltage) => {
        const minVoltage = 0;
        const maxVoltage = 220;

        const minRate = 0;
        const maxRate = 100;

        const minRPM = 0;
        const maxRPM = 1700;

        let rpm
        let rate
    
        if (voltage > minVoltage && voltage < maxVoltage) {
            rpm = (voltage / maxVoltage) * maxRPM;
            rate = (rpm/maxRPM) * maxRate
        } else if (voltage <= minVoltage) {
            rpm = minRPM;
            rate = minRate;
        } else if (voltage => maxVoltage) {
            rpm = maxRPM;
            rate = maxRate;
        }
    
        rpm = Math.floor(rpm);
        rate = Math.floor(rate);
            
        return {rpm,rate};
    }

    createInsertQuery(tableArr, obj, transaction_id, last_dt) {
        let result = [];
        let column = "(measurement_time, metrics_info_id, sensor_id, domain_id, measurement_value, measurement_angle, transaction_id, analysis_data, recording_time, gateway_ip_address)";
      
        tableArr.forEach(t => {
          let values = "";
          obj[t].forEach(element => {
            let measurement_value = 0;
            let measurement_angle = 0;
            let measurement_text = null;
      
            switch(element.format) {
                case "value":
                    measurement_value = element.value;
                    break;
                case "angle":
                    measurement_angle = element.value;
                    break;
                case "text":
                    measurement_text = element.value;
                    break;              
            }
            values += `('${last_dt}',${element.metrics_info_id},${element.sensor_id},${element.domain_id},${measurement_value},${measurement_angle},${transaction_id},${measurement_text},now(),null),`;
          });
          
          let map = { table: t, column: column, value: values.replace(/,$/, '')};
          result.push(map);
        });
      
        return result;
    }

    createInsertQuery(obj, transaction_id, last_dt){
        let result = {};
        let col = '(reg_date,transaction_id,';
        let values = `('${last_dt}',${transaction_id},`;

        obj.forEach(element => {
            col += `${element.col},`;
            values += `'${element.val}',`;
        });

        result.column = col.replace(/,$/, '') + ')';
        result.values = values.replace(/,$/, '') + ')';

        return result;
    }

    

    createJsonParser(name, obj, transaction_id, last_dt, metricsIdentifierArr) {
        let sensorCount = 0;
        let sensorData = [];
        let powerMeterFlag = false;
        let powerMeterVoltage = 0;
        let metricsIdentifier;
        let databaseParam = [];

        obj.forEach(val => {
            if(val.use == "true")
            {   
                let measurement_value = 0;
                let measurement_angle = 0;
                let measurement_text = null;
                let colkey = null;
                let colval = 0;
          
                switch(val.format) {
                    case "value":
                        measurement_value = val.value;
                        break;
                    case "angle":
                        measurement_angle = val.value;
                        break;
                    case "text":
                        measurement_text = val.value;
                        break;              
                }
    
                const content = {
                    measurementTime: last_dt,
                    metricsIdentifier: val.resourceid,
                    measurementValue: measurement_value,
                    measurementAngle: measurement_angle,
                    analysisDt: measurement_text,
                    transactionId: transaction_id,
                    imageIdtfNm: null,
                    imageTag: null
                };

                const database = {
                    col: val.column,
                    val: val.value
                }

                if(metricsIdentifierArr.includes(val.resourceid)) {
                    powerMeterFlag = true;
                    powerMeterVoltage = measurement_value;
                    metricsIdentifier = val.resourceid;
                }
    
                sensorData.push(content);
                databaseParam.push(database);
                sensorCount++;
            }            
        });

        if(powerMeterFlag) {
            const { rpm,rate } = this.getRPM(powerMeterVoltage);

            if(metricsIdentifier == "FDS017V01"){              
                sensorData.push({
                    measurementTime: last_dt,
                    metricsIdentifier: "FDS017F01",
                    measurementValue: rate,
                    measurementAngle: 0,
                    analysisDt: null,
                    transactionId: transaction_id,
                    imageIdtfNm: null,
                    imageTag: null
                });
                databaseParam.push({
                    col: "FAN1_RATE",
                    val: rate
                });
                sensorCount++;

                sensorData.push({
                    measurementTime: last_dt,
                    metricsIdentifier: "FDS017R01",
                    measurementValue: rpm,
                    measurementAngle: 0,
                    analysisDt: null,
                    transactionId: transaction_id,
                    imageIdtfNm: null,
                    imageTag: null
                });
                databaseParam.push({
                    col: "FAN1_RPM",
                    val: rpm
                });
                sensorCount++;
            }else if(metricsIdentifier == "FDS017V02"){
                sensorData.push({
                    measurementTime: last_dt,
                    metricsIdentifier: "FDS017F02",
                    measurementValue: rate,
                    measurementAngle: 0,
                    analysisDt: null,
                    transactionId: transaction_id,
                    imageIdtfNm: null,
                    imageTag: null
                });
                databaseParam.push({
                    col: "FAN2_RATE",
                    val: rate
                });
                sensorCount++;

                sensorData.push({
                    measurementTime: last_dt,
                    metricsIdentifier: "FDS017R02",
                    measurementValue: rpm,
                    measurementAngle: 0,
                    analysisDt: null,
                    transactionId: transaction_id,
                    imageIdtfNm: null,
                    imageTag: null
                });
                databaseParam.push({
                    col: "FAN2_RPM",
                    val: rpm
                });
                sensorCount++;
            }else if(metricsIdentifier == "FDS017V03"){
                sensorData.push({
                    measurementTime: last_dt,
                    metricsIdentifier: "FDS017F03",
                    measurementValue: rate,
                    measurementAngle: 0,
                    analysisDt: null,
                    transactionId: transaction_id,
                    imageIdtfNm: null,
                    imageTag: null
                });
                databaseParam.push({
                    col: "FAN3_RATE",
                    val: rate
                });
                sensorCount++;

                sensorData.push({
                    measurementTime: last_dt,
                    metricsIdentifier: "FDS017R03",
                    measurementValue: rpm,
                    measurementAngle: 0,
                    analysisDt: null,
                    transactionId: transaction_id,
                    imageIdtfNm: null,
                    imageTag: null
                });
                databaseParam.push({
                    col: "FAN3_RPM",
                    val: rpm
                });
                sensorCount++;
            }            
        }

        const ret = {name: name, body: { totalCnt:sensorCount, sensorData:sensorData }, database:databaseParam};

        return ret;
    }

    createJsonParserVirtual() {

    }

    LogType = {
        Common: 'Common',
        PLC: 'PLC',
        Framework: 'Framework',
        LocalDB: 'LocalDB',
        FrameworkDB: 'FrameworkDB',
        VSModel: 'VSModel'
    }
}

module.exports = Func;