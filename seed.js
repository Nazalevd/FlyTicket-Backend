const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const cities = [
    "Adana", "Adıyaman", "Afyonkarahisar", "Ağrı", "Amasya", "Ankara", "Antalya", "Artvin", "Aydın", "Balıkesir",
    "Bilecik", "Bingöl", "Bitlis", "Bolu", "Burdur", "Bursa", "Çanakkale", "Çankırı", "Çorum", "Denizli",
    "Diyarbakır", "Edirne", "Elazığ", "Erzincan", "Erzurum", "Eskişehir", "Gaziantep", "Giresun", "Gümüşhane", "Hakkari",
    "Hatay", "Isparta", "Mersin", "İstanbul", "İzmir", "Kars", "Kastamonu", "Kayseri", "Kırklareli", "Kırşehir",
    "Kocaeli", "Konya", "Kütahya", "Malatya", "Manisa", "Kahramanmaraş", "Mardin", "Muğla", "Muş", "Nevşehir",
    "Niğde", "Ordu", "Rize", "Sakarya", "Samsun", "Siirt", "Sinop", "Sivas", "Tekirdağ", "Tokat",
    "Trabzon", "Tunceli", "Şanlıurfa", "Uşak", "Van", "Yozgat", "Zonguldak", "Aksaray", "Bayburt", "Karaman",
    "Kırıkkale", "Batman", "Şırnak", "Bartın", "Ardahan", "Iğdır", "Yalova", "Karabük", "Kilis", "Osmaniye", "Düzce"
];

const citySchema = new mongoose.Schema({
    city_id: { type: String, required: true, unique: true },
    city_name: { type: String, required: true }
});

const userSchema = new mongoose.Schema({
    name: String,
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: { type: String, default: "user" }
});

const City = mongoose.models.City || mongoose.model('City', citySchema);
const User = mongoose.models.User || mongoose.model('User', userSchema);

mongoose.connect('mongodb://127.0.0.1:27017/FlyTicketDB')
    .then(async () => {
        console.log("MongoDB connected successfully.");

        await City.deleteMany({});
        
        const formattedCities = cities.map((cityName, index) => {
            const plakaNo = String(index + 1).padStart(2, '0'); 
            return {
                city_id: plakaNo,
                city_name: cityName
            };
        });

        await City.insertMany(formattedCities);
        console.log(`✓ 81 City names successfully seeded in explicit format (city_id & city_name).`);

        await User.deleteMany({ email: "test@gmail.com" });
        
        const plainPassword = "test123"; 
        const hashedPassword = await bcrypt.hash(plainPassword, 10);

        await User.create({
            name: "FlyTicket Admin",
            email: "test@gmail.com",
            password: hashedPassword,
            role: "admin" 
        });

        console.log("✓ Admin credentials created successfully.");
        console.log("-----------------------------------------");
        console.log("Admin Email   : test@gmail.com");
        console.log("Admin Password: test123");
        console.log("-----------------------------------------");


        const Flight = mongoose.models.Flight || mongoose.model('Flight', new mongoose.Schema({}, { strict: false }));
        await Flight.deleteMany({});
        console.log("✓ All default background flights have been successfully purged. Database is clean.");

        process.exit(0);
    })
    .catch(err => {
        console.error("Critical error occurred while seeding the database:", err);
        process.exit(1);
    });