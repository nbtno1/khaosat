const databaseName = process.env.MONGO_INITDB_DATABASE;
const user = process.env.MONGO_APP_USERNAME;
const password = process.env.MONGO_APP_PASSWORD;
if (!databaseName || !user || !password) throw Error("Thiếu cấu hình người dùng MongoDB của ứng dụng.");
db.getSiblingDB(databaseName).createUser({ user, pwd: password, roles: [{ role: "readWrite", db: databaseName }] });
