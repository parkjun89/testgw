const functions = require("./func");
const func = new functions();

class Log {
    Writes = (flag, str) => {
        console.log(`${func.dateFormat(new Date (), "%Y-%m-%d %H:%M:%S", false)} [${flag}] - ${str}`);
    }
}

module.exports = Log;