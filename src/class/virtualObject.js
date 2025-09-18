const QueueObj = require("../class/queue");

var virtualhistoryQueue_DT = new QueueObj();
var virtualhistoryQueue_Data = new QueueObj();

class VirtualInputDataObj {
    constructor(imageIdtfNm, imageTag, MetricsIdentifies) {
        this.virtualObj = {};

        this.virtualObj.imageIdtfNm = imageIdtfNm;
        this.virtualObj.imageTag = imageTag;
        this.virtualObj.totalCnt = 61;
        this.virtualObj.metricsIdentifies = MetricsIdentifies;
        this.virtualObj.metricsIdentifies_data = {};
    }

    setData(dt, data) {
        this.virtualObj.metricsIdentifies_data.measurementTime = dt;
        this.virtualObj.totalCnt = data.length;

        for(let i=0; i < this.virtualObj.metricsIdentifies.length; i++){       
            this.virtualObj.metricsIdentifies_data[this.virtualObj.metricsIdentifies[i]] = [];
        }
        
        for(let i=0; i < data.length; i++){                            
            for (var key in data[i]) {
                this.virtualObj.metricsIdentifies_data[key].push(data[i][key]);
            };
        }
        
        return this.virtualObj;
    }
}

module.exports = VirtualInputDataObj;