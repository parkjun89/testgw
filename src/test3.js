const json = {

    code: '1111',
    
    message: 'success'
    
    }

let obj = {};

console.log(json.hasOwnProperty('FDS001'));

if(!obj.hasOwnProperty('FDS001')){
    obj['FDS001'] = {};
    console.log("create..");
}

obj['FDS001'].sensorData = [];
obj['FDS001'].sensorData.push(1);
obj['FDS001'].sensorData.push(2);
obj['FDS001'].sensorData.push(3);

console.log(obj);

obj.forEach(element => {
    console.log(element);
});