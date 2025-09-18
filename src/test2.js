const functions = require("./class/func");
const func = new functions();

const QueueObj = require("./class/queue");

var virtualhistoryQueue_DT = new QueueObj();

const datetime = '2025-09-16 10:52:58';

if(virtualhistoryQueue_DT.count() == 0) {
    console.log(`-- datetime : ${datetime}`);
    for(let i=60; i>=1; i--){        
        let dt = new Date(datetime);
        const dts = new Date(dt.setMinutes(dt.getMinutes() - i));
        
        console.log(`-- dts : ${dts}`);
        virtualhistoryQueue_DT.enqueue(func.dateFormat(dts, "%Y-%m-%d %H:%M:%S", false));
    }
}