const net = require("net");
var wdt = require("../wdt");
var util = require('util');

var BitArray = require("../class/node-bitarray");

const Log = require('../class/log');
const log = new Log();

const functions = require("../class/func");
const func = new functions();

const queue = require("../class/queue");
var queueObject = queue.QueueObj;

const downRegisters = [40010, 
                        40026,
                        40031, 40032, 40033, 40034, 40042, 40099, 40100, 40101, 40102, 40103, 40104, 40105];

const MODBUS_READ_FUNC = Object.freeze({
    0x01: 40000,
    0x02: 10000,
    0x03: 40000,
    0x04: 30000,
});

class ModbusTcp {
    constructor(config) {

        const events = require("events");
        this.modbus_event = new events();

        this.modbus_socket_state = "init";
        this.runCheck = false;
        this.retrying = false;

        this.conf = {
            name: config.name,
            host: config.host,
            port: config.port,
            idx: 0,
            interval: 5000,
            runCheck: false,
        };

        this.AddressReq = config.request;
        this.MappingTable = config.mapping;
        //console.log("MappingTable : ", this.MappingTable);

        this.RawData = {};
        this.DataMap = {};

        this.client = new net.Socket();

        this.client.on("connect", () => {
            this.isConnectState = true;
            this.modbus_socket_state = "upload";
            this.retrying = false;

            this.timerStart();
        });

        this.client.on("data", (data) => {
            const result = modbus_response(data, this.conf.name, this.modbus_event);
            if (result != null) {
                if (result.code == "SUCCESS") {
                    this.RawData[result.sequence] = result;
                    this.MappingTable = modbus_setdatamap(
                        result,
                        this.MappingTable,
                        this.AddressReq
                    );
                    //console.log("this.MappingTable : ", util.inspect(this.MappingTable, {depth: 5}));				
                }
            }
        });
        this.client.on("close", () => {
            //console.log("Connection closed");
            log.Writes(func.LogType.PLC, `Connection Closed.`);
            this.client.destroy();

            clearInterval(this.readRegisterIntervalId);
            clearInterval(this.writeRegisterIntervalId);

            if (!this.retrying) {
                this.retrying = true;
                this.isConnectState = false;
                this.modbus_socket_state = "reconnect";

                //console.log("Reconnecting... [isConnectState : " + this.isConnectState + "]");
                log.Writes(func.LogType.PLC, `Reconnecting... (isConnectState : ${this.isConnectState })`);
            }

            //setTimeout(this.modbus_connect, 1000);
            this.modbus_connect();
        });
        this.client.on("end", () => {
            //console.log("Connection end");
            log.Writes(func.LogType.PLC, `Connection End.`);
            this.client.destroy();
            clearInterval(this.readRegisterIntervalId);
            clearInterval(this.writeRegisterIntervalId);
        });
        this.client.on("error", () => {
            //console.log("Connection error");
            log.Writes(func.LogType.PLC, `Connection Error.`);
            this.client.destroy();
            this.modbus_socket_state = "reconnect";
        });
        this.client.on("timeout", () => {
            //console.log("Connection Timeout...");
            log.Writes(func.LogType.PLC, `Connection Timeout.`);
            this.client.destroy();
        });

        this.modbus_connect();
    }

    modbus_connect() {
        setTimeout(() => {
            /// connect listener modify
            this.client.connect(this.conf.port, this.conf.host, () => {
                //console.log("(", this.conf.name, ") Connected...");
                log.Writes(func.LogType.PLC, `(${this.conf.name}) Connected...`);
            });
        }, 1000);
    }

    setInterval(value) {
        this.conf.interval = value;
        //console.log(`setting interval : ${this.conf.interval}`);
        log.Writes(func.LogType.PLC, `Setting Timer Iinterval : ${this.conf.interval}`);
    }

    requestAddrLoad() {
        return this.AddressReq;
    }

    timerStart() {
        // ReadTimer
        this.readRegisterIntervalId = setInterval(() => {
            if (this.modbus_socket_state == "upload") {
                modbus_request(this.client, this.AddressReq, this.conf.name);
            }
        }, this.conf.interval);

        // WriteTimer
        // this.writeRegisterIntervalId = setInterval(() => {	
        // 	if (this.client != null) {		
        // 		// console.log("queueObject.dataStore.length : ", queueObject.dataStore.length);
        // 		if (queueObject.dataStore.length > 0) {
        // 			var dataObj = queueObject.dequeue();
        // 			console.log(`[this.client] --> ${this.client.toString()}`);
        // 			console.log(`[Write] --> ${dataObj}`);
        // 			this.client.write(dataObj);
        // 		}
        // 	}
        // }, 50);
    }

    WriteSingleCoile(addr, val) {
        const obj = {
            address: addr,
            value: val,
        };

        queueObject.enqueue(obj);
    }

    async WriteSingleRegister(obj) {
        return await modbus_write(this.client, obj);
    }

    RawDataLoad() {
        return this.RawData;
    }

    DataMapLoad() {
        return this.MappingTable;
    }
}

function modbus_write(client, obj) {
    return new Promise(resolve => {
        let idx = 0;
        let result = [];
        var writeIntervalId = setInterval(() => {			
            try
            {
                if(idx < obj.control.length){
                    if(downRegisters.includes(obj.control[idx].resourceid)) {
                        
                        var HeaderFrame = Buffer.from([
                            0x00,
                            0xfd,
                            0x00,
                            0x00,
                            0x00,
                            0x06,
                            0x01,
                            0x06,
                        ]);
                
                        const register = obj.control[idx].resourceid - MODBUS_READ_FUNC[0x03];
                
                        var bodyFrame = Buffer.concat([
                            func.hex16(register),
                            func.hex16(obj.control[idx].value),
                        ]);
                        var FullFrame = Buffer.concat([HeaderFrame, bodyFrame]);
                
                        //console.log("--> Modbus Write Request Data : " + FullFrame.toString("hex"));
                        
                        log.Writes(func.LogType.PLC, `Modbus Request : ${FullFrame.toString("hex")}`);
                
                        client.write(FullFrame);

                        result[idx] = { resourceid: obj.control[idx].resourceid, result: "SUCCESS" };
                    } else {
                        //console.log(`### WriteRegister ResourceID Not Included (${obj.control[idx].resourceid})...`);                        
                        log.Writes(func.LogType.PLC, `WriteRegister ResourceID Not Included (${obj.control[idx].resourceid})...`);

                        result[idx] = { resourceid: obj.control[idx].resourceid, result: "FAIL" };
                    }																
                    idx++;
                }else{
                    clearInterval(writeIntervalId);
                    const ret = { seq: obj.seq, control: result };                
                    resolve(ret);
                }
            }	
            catch(e)
            {
                //console.log("Exception... : ", e);                
                log.Writes(func.LogType.PLC, `Modbus Write Exception : ${e}`);
                clearInterval(writeIntervalId);
                                
                const ret = { seq: obj.seq, control: "FAIL" };             
                resolve(ret);
            }
            
        }, 100);  
    });
}

function modbus_request(client, map, name) {
    var Reqidx = 0;
    var refreshIntervalId = setInterval(function() {
        if (Reqidx >= map.length) {
            clearInterval(refreshIntervalId);
            runCheck = false;

            //console.log("MODBUS REQUEST Proccess Finish!! (" + Reqidx + "/" + map.length + ")");            
            log.Writes(func.LogType.PLC, `Modbus Request Proccess Finish!! (${Reqidx}/${map.length})`);
        } else {
            runCheck = true;

            // REQUEST SEND
            //console.log("req_type : ", map[Reqidx].type);

            var HeaderFrame = Buffer.from([
                0x00,
                map[Reqidx].seq,
                0x00,
                0x00,
                0x00,
                0x06,
                map[Reqidx].slaveid,
                map[Reqidx].func,
            ]);
            var bodyFrame = Buffer.concat([
                func.hex16(map[Reqidx].start),
                func.hex16(map[Reqidx].count),
            ]);
            var FullFrame = Buffer.concat([HeaderFrame, bodyFrame]);
            //console.log("---> Modbus Request Data (",name,") : " + FullFrame.toString("hex"));                
            log.Writes(func.LogType.PLC, `Modbus Request (${name}) : ${FullFrame.toString("hex")}`);

            client.write(FullFrame);
            Reqidx++;
        }
    }, 500);
}

function modbus_response(data, name, emitter) {
    var result = null;

    if (data.length < 9) {
        //console.log("<--- Modbus Receive Data (",name,") : " + data.toString("hex") + "(LengthError..)" );                
        log.Writes(func.LogType.PLC, `Modbus Receive (${name}) : ${data.toString("hex")} (LengthError..)`);
        return;
    } else {
        var sequenceid = data[1];
        var funct = data[7];
        if (funct == 0x83) {
            // Modbus Error
            var ErrorCode = data[8];
            var msg = "";
            switch (ErrorCode) {
                case 0x01:
                    msg = "Modbus Error Code(0x01) : Illegal Function";
                    break;
                case 0x02:
                    msg = "Modbus Error Code(0x02) : Illegal Data Address";
                    break;
                case 0x03:
                    msg = "Modbus Error Code(0x03) : Illegal Data Value";
                    break;
                case 0x04:
                    msg = "Modbus Error Code(0x04) : Slave Device Failure";
                    break;
                case 0x05:
                    msg = "Modbus Error Code(0x05) : Acknowledge";
                    break;
                case 0x06:
                    msg = "Modbus Error Code(0x06) : slave Device Busy";
                    break;
                case 0x07:
                    msg = "Modbus Error Code(0x07) : Negative Acknowledge";
                    break;
                case 0x08:
                    msg = "Modbus Error Code(0x08) : Memory Parity Error";
                    break;
                case 0x0a:
                    msg = "Modbus Error Code(0x0a) : Gateway Path Unavaliable";
                    break;
                case 0x0b:
                    msg =
                        "Modbus Error Code(0x0b) : Gateway Target Device Failed to Respond";
                    break;
            }

            //console.log("<--- Modbus Receive Data (",name,") : " + data.toString("hex"),"->",msg);                         
            log.Writes(func.LogType.PLC, `Modbus Receive (${name}) : ${data.toString("hex")} -> ${msg}`);

            result = {
                code: "ERROR",
                function: funct,
                sequence: sequenceid,
                payload: null,
                register: null,
            };
        } else if (funct == 0x01) {
            //console.log("<--- Modbus Receive Data 0x01 (Read Coils) (",name,") : " + data.toString("hex"));
            log.Writes(func.LogType.PLC, `Modbus Receive [Read Coils (0x01)] (${name}) : ${data.toString("hex")}`);

            var bodyLength = data[8];
            if (bodyLength == data.length - 9) {
                var BufBody = Buffer.alloc(bodyLength);
                data.copy(BufBody, 0, 9, bodyLength + 9);

                var register = [];
                var payload = BufBody;

                const arr = Array.prototype.slice.call(payload, 0);

                const bitDataArr = arr.map(BitArray.factory).map(String);
                const val = [];
                var idx = 0;
                for (var i = 0; i < bitDataArr.length; i++) {
                    for (var j = 0; j < bitDataArr[i].length; j++) {
                        val[idx] = bitDataArr[i][j];

                        register.push(bitDataArr[i][j]);
                        idx++;
                    }
                }

                result = {
                    code: "SUCCESS",
                    function: funct,
                    sequence: sequenceid,
                    payload: payload,
                    register: register,
                };
            }

        } else if (funct == 0x03) {
            //console.log("<--- Modbus Receive Data 0x03 (Read Holding Registers) (",name,") : " + data.toString("hex"));                                    
            log.Writes(func.LogType.PLC, `Modbus Receive [Read Holding Registers (0x03)] (${name}) : ${data.toString("hex")}`);

            var bodyLength = data[8];
            if (bodyLength == data.length - 9) {
                var BufBody = Buffer.alloc(bodyLength);
                data.copy(BufBody, 0, 9, bodyLength + 9);

                var register = [];
                var payload = BufBody;

                for (var i = 0; i < BufBody.length; i += 2) {
                    register.push(BufBody.readInt16BE(i));
                }

                result = {
                    code: "SUCCESS",
                    function: funct,
                    sequence: sequenceid,
                    payload: payload,
                    register: register,
                };
            }
        } else if (funct == 0x04) {
            //console.log("<--- Modbus Receive Data 0x04 (Read Input Registers) (",name,") : " + data.toString("hex"));                                           
            log.Writes(func.LogType.PLC, `Modbus Receive [Read Input Registers (0x04)] (${name}) : ${data.toString("hex")}`);

            var bodyLength = data[8];
            if (bodyLength == data.length - 9) {
                var BufBody = Buffer.alloc(bodyLength);
                data.copy(BufBody, 0, 9, bodyLength + 9);

                var register = [];
                var payload = BufBody;

                for (var i = 0; i < BufBody.length; i += 2) {
                    register.push(BufBody.readInt16BE(i));
                }

                result = {
                    code: "SUCCESS",
                    function: funct,
                    sequence: sequenceid,
                    payload: payload,
                    register: register,
                };

                //console.log("########## result : ", result);
            }
        } else if (funct == 0x05) {
            // Write Coil Staus Response
            if (sequenceid == 0xfe) {
                var FrameBody = Buffer.alloc(data[5]);
                data.copy(FrameBody, 0, 6, data[5] + 6);

                var SingleWrite_Register = FrameBody.readUInt16BE(2) + MODBUS_READ_FUNC[0x03];
                var SingleWrite_Value = FrameBody.readInt16BE(4);

                if (SingleWrite_Value > 0) SingleWrite_Value = 1;

                //console.log("<--- Modbus WriteSingleRegister Receive Data (",name,") : " + data.toString("hex") +" (" + SingleWrite_Register + " / " + SingleWrite_Value + ")");
                log.Writes(func.LogType.PLC, `Modbus Receive [WriteSingleRegister)] (${name}) : ${data.toString("hex")} (${SingleWrite_Register}/${SingleWrite_Value})`);

                // event emitter 
                emitter.emit("modbus_writesingle_response", { register: SingleWrite_Register, value: SingleWrite_Value });
            }
        } else if (funct == 0x06) {
            // WriteSingleRegister Response
            // 00 01 00 00 00 06 01 06 00 01 00 ff (SingleWrite Request)
            // 00 01 00 00 00 06 01 06 00 01 00 ff (SingleWrite Response)
            var FrameBody = Buffer.alloc(data[5]);
            data.copy(FrameBody, 0, 6, data[5] + 6);

            var SingleWrite_Register = FrameBody.readUInt16BE(2) + MODBUS_READ_FUNC[0x03];
            var SingleWrite_Value = FrameBody.readInt16BE(4);

            //console.log("<--- Modbus WriteSingleRegister Receive Data (",name,") : " + data.toString("hex") +" (" + SingleWrite_Register + " / " + SingleWrite_Value + ")");
            log.Writes(func.LogType.PLC, `Modbus Receive [WriteSingleRegister)] (${name}) : ${data.toString("hex")} (${SingleWrite_Register}/${SingleWrite_Value})`);

            // event emitter 
            emitter.emit("modbus_writesingle_response", { register: SingleWrite_Register, value: SingleWrite_Value });
        }
    }

    return result;
}

function modbus_setdatamap(data, mapping, addr) {
    const obj = object_filter(addr, "seq", data.sequence);

    if (obj != null) {
        if (obj.func == 0x01) {
            data.register = data.register.slice(0, obj.count);
        }

        if (obj.count == data.register.length) {
            //console.log("data : ", data);
            for (var idx = 0; idx < data.register.length; idx++) {
                const regster_index = idx + obj.start;

                const registerId = MODBUS_READ_FUNC[obj.func] + regster_index;

                // map register search				
                for (var midx = 0; midx < mapping.length; midx++) {
                    if (mapping[midx].seq == obj.seq)
                    {
                        mapping[midx].last_dt = func.dateFormat (new Date (), "%Y-%m-%d %H:%M:%S", false);

                        for (var i = 0; i < mapping[midx].map.length; i++) {
                            if (mapping[midx].map[i].register == registerId) {
                                const buf_u16 = Buffer.from([data.payload[idx * 2], data.payload[(idx * 2) + 1]]);

                                if (mapping[midx].map[i].type == "UInt16") {
                                    if (mapping[midx].map[i].endian == "BE") {
                                        mapping[midx].map[i].value = func.roundNumber(
                                            buf_u16.readUInt16BE() * mapping[midx].map[i].scale,
                                            1
                                        );
                                    } else {
                                        mapping[midx].map[i].value = func.roundNumber(
                                            buf_u16.readUInt16LE() * mapping[midx].map[i].scale,
                                            1
                                        );
                                    }
                                } else if (mapping[midx].map[i].type == "Int16") {
                                    if (mapping[midx].map[i].endian == "BE") {
                                        mapping[midx].map[i].value = func.roundNumber(
                                            data.register[idx] * mapping[midx].map[i].scale,
                                            1
                                        );
                                    } else {
                                        mapping[midx].map[i].value = func.roundNumber(
                                            buf_u16.readUInt16LE() * mapping[midx].map[i].scale,
                                            1
                                        );
                                    }
                                } else if (mapping[midx].map[i].type == "UInt32") {
                                    let buf_h = Buffer.allocUnsafe(2);
                                    let buf_l = Buffer.allocUnsafe(2);

                                    buf_h.writeInt16BE(data.register[idx]); // Big endian
                                    buf_l.writeInt16BE(data.register[idx + 1]);

                                    const buf = Buffer.concat([buf_h, buf_l]);

                                    var value = buf.readUInt32BE();

                                    mapping[midx].map[i].value = func.roundNumber(
                                        value * mapping[midx].map[i].scale,
                                        1
                                    );
                                    idx += 1;
                                } else if (mapping[midx].map[i].type == "Float") {
                                    let buf_h = Buffer.allocUnsafe(2);
                                    let buf_l = Buffer.allocUnsafe(2);

                                    if (mapping[midx].map[i].endian == "BE") {
                                        buf_h.writeInt16BE(data.register[idx]); // Big endian
                                        buf_l.writeInt16BE(data.register[idx + 1]);
                                    } else {
                                        buf_h.writeInt16BE(data.register[idx + 1]); // Little endian
                                        buf_l.writeInt16BE(data.register[idx]);
                                    }

                                    const buf = Buffer.concat([buf_h, buf_l]);

                                    var value = func.roundNumber(byteTofloat(buf) * mapping[midx].map[i].scale, 1);
                                    mapping[midx].map[i].value = value;

                                    idx += 1;
                                } else if (mapping[midx].map[i].type == "Bit") {
                                    mapping[midx].map[i].value = data.register[idx];
                                }

                            }
                        }
                    }
                }
            }
        }
    }
    return mapping;
}

function object_filter(data, key, value) {
    var ret = null;
    data.forEach((element) => {
        if (element[key] == value) {
            ret = element;
        }
    });
    return ret;
}

function swap16(val) {
    var data = ((val & 0xff) << 8) | ((val >> 8) & 0xff);

    if ((data & 0x8000) > 0) {
        data = data - 0x10000;
    }

    return data;
}

function byteTofloat(val) {
    // Create a buffer
    var buf = new ArrayBuffer(4);
    // Create a data view of it
    var view = new DataView(buf);

    // set bytes
    val.forEach(function(b, i) {
        view.setUint8(i, b);
    });

    // Read the bits as a float; note that by doing this, we're implicitly
    // converting it from a 32-bit float into JavaScript's native 64-bit double
    var num = view.getFloat32(0);
    // Done
    //console.log(num);
    return num;
}

module.exports = ModbusTcp;