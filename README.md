# FlyTicket Backend

REST API for FlyTicket, a flight search and booking web app. The user interface is in [FlyTicket-Frontend](https://github.com/Nazalevd/FlyTicket-Frontend).

## Features

- Flight search by origin, destination and date
- Booking with a generated PNR code, and booking lookup by PNR
- Seat counts updated when a ticket is booked or cancelled
- Flight management: add, edit, delete and restore, with checks for schedule conflicts
- User registration and login, with passwords hashed by bcrypt

## Built with

Node.js, Express, MongoDB, Mongoose

## Run it locally

You need Node.js and a MongoDB server running on `127.0.0.1:27017`.

```bash
git clone https://github.com/Nazalevd/FlyTicket-Backend.git
cd FlyTicket-Backend
npm install
node seed.js     # adds the cities and a demo admin; deletes all existing flights
node server.js   # http://localhost:5000
```

`seed.js` prints the demo admin login. It does not add flights, so add some from the admin panel first.

## Main endpoints

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/register`, `/api/login` | Create an account, log in |
| GET | `/api/flights?from=&to=&date=` | Search flights |
| POST | `/api/flights` | Add a flight |
| PUT, DELETE | `/api/flights/:id` | Edit or soft-delete a flight |
| PATCH | `/api/flights/:id/restore` | Restore a deleted flight |
| POST | `/api/book` | Book a ticket |
| POST | `/api/manage-booking` | Find a booking by PNR |
| DELETE | `/api/tickets/:id` | Cancel a ticket |

## Known limitations

This is a learning project and is not ready for production. The API does not check authorization on its endpoints yet, including the admin ones.
