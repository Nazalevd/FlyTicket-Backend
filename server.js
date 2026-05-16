const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');

const app = express();
app.use(cors());
app.use(express.json());

mongoose.connect('mongodb://127.0.0.1:27017/FlyTicketDB') 
    .then(() => console.log('MongoDB connected successfully (FlyTicketDB)'))
    .catch(err => console.error('Error occurred while connecting to MongoDB:', err));


const CitySchema = new mongoose.Schema({
    city_id: { type: String, required: true, unique: true },
    city_name: { type: String, required: true }
});
const City = mongoose.models.City || mongoose.model('City', CitySchema);

const FlightSchema = new mongoose.Schema({
    from_city: { type: String, required: true },
    to_city: { type: String, required: true },
    departure_time: { type: Date, required: true },
    arrival_time: { type: Date, required: true },
    base_price_economy: { type: Number, required: true },
    base_price_business: { type: Number, required: true },
    plane_model: { type: String, default: "Boeing 737" },
    economy_seats: { type: Number, default: 60 },
    business_seats: { type: Number, default: 15 },
    isDeleted: { type: Boolean, default: false }
});
const Flight = mongoose.models.Flight || mongoose.model('Flight', FlightSchema);

const UserSchema = new mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: { type: String, enum: ['user', 'admin'], default: 'user' }
});
const User = mongoose.models.User || mongoose.model('User', UserSchema);

const TicketSchema = new mongoose.Schema({
    flight_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Flight', required: true },
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    passenger_name: String,
    passenger_surname: String,
    passenger_email: String,
    classType: String,
    package: String,
    pricePaid: Number,
    pnr: String,
    bookingDate: { type: Date, default: Date.now }
});
const Ticket = mongoose.models.Ticket || mongoose.model('Ticket', TicketSchema, 'tickets');

app.post('/api/register', async (req, res) => {
    try {
        const { name, email, password, role } = req.body;
        const existingUser = await User.findOne({ email });
        if (existingUser) return res.status(400).json({ message: 'This email is already in use' });

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        const newUser = new User({ name, email, password: hashedPassword, role: role || 'user' });
        await newUser.save();
        res.status(201).json({ message: 'Registration successful!' });
    } catch (error) { res.status(500).json({ message: 'Server error', error }); }
});

app.post('/api/login', async (req, res) => {
    const { email, password, isAdminPage } = req.body; 
    try {
        const user = await User.findOne({ email });
        if (!user) return res.status(404).json({ message: "User not found" });

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) return res.status(400).json({ message: "Invalid password!" });

        if (user.role === 'admin' && !isAdminPage) {
            return res.status(403).json({ 
                message: "You cannot log in from here with an admin account. Please be directed to the Admin Panel.",
                isAdmin: true 
            });
        }

        if (user.role !== 'admin' && isAdminPage) {
            return res.status(403).json({ 
                message: "Access Denied! This panel is restricted to admin accounts only."
            });
        }
        res.json({
            user: { _id: user._id, name: user.name, email: user.email, role: user.role }
        });

    } catch (error) { res.status(500).json({ message: "Server error" }); }
});

app.get('/api/flights', async (req, res) => {
    try {
        const { from, to, date } = req.query;

        if (!from || !to) {
            return res.status(400).json({ message: "Origin and destination are required." });
        }

        const searchDate = date ? new Date(date) : new Date();
        searchDate.setHours(0, 0, 0, 0);

        const query = {
            from_city: from,
            to_city: to,
            departure_time: { $gte: searchDate },
            isDeleted: { $ne: true }
        };

        const flights = await await mongoose.model('Flight').find(query).sort({ departure_time: 1 });
        res.json(flights);
    } catch (error) {
        console.error("Flight search error:", error);
        res.status(500).json({ message: "Internal server error." });
    }
});

app.get('/api/flights/:id', async (req, res) => {
    try {
        const flight = await Flight.findById(req.params.id);
        if (!flight) return res.status(404).json({ message: "Flight not found!" });
        res.json(flight);
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
});

app.get('/api/admin/all-flights', async (req, res) => {
    try {
        const allFlights = await Flight.find();
        const now = new Date();
        const data = {
            active: allFlights.filter(f => !f.isDeleted && new Date(f.departure_time) > now),
            past: allFlights.filter(f => !f.isDeleted && new Date(f.departure_time) <= now),
            deleted: allFlights.filter(f => f.isDeleted === true)
        };
        res.json(data);
    } catch (error) { res.status(500).json({ message: error.message }); }
});

app.post('/api/flights', async (req, res) => {
    try {
        const flightData = req.body;
        const dep = new Date(flightData.departure_time);
        const arr = new Date(flightData.arrival_time);
        const now = new Date();

        if (dep < now) return res.status(400).json({ message: "Flights cannot be added for past dates!" });
        if ((arr - dep) / (1000 * 60) < 60) return res.status(400).json({ message: "Flight duration must be at least 1 hour!" });

        const departureConflict = await Flight.findOne({
            isDeleted: false,
            from_city: flightData.from_city,
            departure_time: dep
        });
        if (departureConflict) {
            return res.status(400).json({ 
                message: `Scheduling Conflict: Another flight is already scheduled to depart from ${flightData.from_city} at exactly this time (${dep.toLocaleTimeString('tr-TR')}).` 
            });
        }

        const arrivalConflict = await Flight.findOne({
            isDeleted: false,
            to_city: flightData.to_city,
            arrival_time: arr
        });
        if (arrivalConflict) {
            return res.status(400).json({ 
                message: `Scheduling Conflict: Another flight is already scheduled to arrive in ${flightData.to_city} at exactly this time (${arr.toLocaleTimeString('tr-TR')}).` 
            });
        }

        const newFlight = new Flight(flightData);
        await newFlight.save();
        res.status(201).json(newFlight);
    } catch (error) { res.status(500).json({ message: "Flight saving error", error: error.message }); }
});

app.put('/api/flights/:id', async (req, res) => {
    try {
        const flightData = req.body;
        const dep = new Date(flightData.departure_time);
        const arr = new Date(flightData.arrival_time);

        const departureConflict = await Flight.findOne({
            _id: { $ne: req.params.id },
            isDeleted: false,
            from_city: flightData.from_city,
            departure_time: dep
        });
        if (departureConflict) {
            return res.status(400).json({ message: "Update Failed: Launch time conflicts with another flight." });
        }

        const arrivalConflict = await Flight.findOne({
            _id: { $ne: req.params.id },
            isDeleted: false,
            to_city: flightData.to_city,
            arrival_time: arr
        });
        if (arrivalConflict) {
            return res.status(400).json({ message: "Update Failed: Landing time conflicts with another flight." });
        }

        const updatedFlight = await Flight.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after' });
        res.json(updatedFlight);
    } catch (error) { res.status(500).json({ message: "Update error" }); }
});

app.delete('/api/flights/:id', async (req, res) => {
    try {
        await Flight.findByIdAndUpdate(req.params.id, { isDeleted: true });
        res.json({ message: "Flight marked as deleted." });
    } catch (error) { res.status(500).json({ message: "Server error" }); }
});

app.patch('/api/flights/:id/restore', async (req, res) => {
    try {
        await Flight.findByIdAndUpdate(req.params.id, { isDeleted: false });
        res.json({ message: "Flight restored." });
    } catch (error) { res.status(500).json({ message: "Server error" }); }
});

app.post('/api/book', async (req, res) => {
    try {
        const { flightId, userId, name, surname, email, classType, pkg, price } = req.body;

        if (!flightId || !name || !price) {
            return res.status(400).json({ message: "Missing required fields" });
        }

        const pnr = Math.random().toString(36).substring(2, 8).toUpperCase();

        const newTicket = new Ticket({
            flight_id: flightId,
            user_id: userId || null,
            passenger_name: name,
            passenger_surname: surname,
            passenger_email: email,
            classType: classType,
            package: pkg,
            pricePaid: price,
            pnr: pnr
        });

        const savedTicket = await newTicket.save();

        const flight = await Flight.findById(flightId);
        if (flight) {
            if (classType === 'business') flight.business_seats -= 1;
            else flight.economy_seats -= 1;
            await flight.save();
        }

        res.status(201).json({ message: "Booking successful!", pnr: pnr });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

app.get('/api/my-tickets/:userId', async (req, res) => {
    try {
        const userId = new mongoose.Types.ObjectId(req.params.userId);
        const tickets = await Ticket.find({ user_id: userId }).populate('flight_id');
        res.json(tickets);
    } catch (error) {
        res.status(500).json({ message: "Tickets could not be retrieved." });
    }
});

app.post('/api/manage-booking', async (req, res) => {
    try {
        const { pnr } = req.body;
        if (!pnr) return res.status(400).json({ message: "PNR is required." });

        const ticket = await Ticket.findOne({ pnr: pnr.toUpperCase().trim() }).populate('flight_id');
        if (!ticket) return res.status(404).json({ message: "No active booking found with the provided PNR." });

        res.json(ticket);
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
});

app.delete('/api/tickets/:id', async (req, res) => {
    try {
        const ticket = await Ticket.findById(req.params.id);
        if (!ticket) return res.status(404).json({ message: "Ticket not found." });

        const { flight_id, classType } = ticket;
        const flight = await Flight.findById(flight_id);
        
        if (flight) {
            if (classType === 'business') flight.business_seats += 1;
            else flight.economy_seats += 1;
            await flight.save();
        }

        await Ticket.findByIdAndDelete(req.params.id);
        res.json({ message: "Ticket canceled successfully. Seat inventory updated." });
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
});

app.get('/api/admin/stats', async (req, res) => {
    try {

        const registeredUsersCount = await User.countDocuments({ role: 'user' });
        res.json({ users: registeredUsersCount });
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
});

app.get('/api/tickets', async (req, res) => {
    try {
        const tickets = await Ticket.find().populate('flight_id').sort({ bookingDate: -1 });
        res.json(tickets);
    } catch (error) { res.status(500).json({ message: error.message }); }
});

app.listen(5000, () => console.log('FlyTicket Backend Server running smoothly on port 5000'));