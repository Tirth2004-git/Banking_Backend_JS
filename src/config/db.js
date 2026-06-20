const mongoose = require("mongoose");

const connDB = () => {
  return mongoose
    .connect(process.env.MONGO_URL)
    .then(() => {
      console.log("server is connected to DB");
    })
    .catch((err) => {
      console.log(`connecting to DB ERROR : ${err}`);
      process.exit(1);
    });
};

module.exports = connDB