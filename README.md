# 📚 Library Management System (Full Stack Web Application)

A complete Library Management System built using **Node.js, Express, MySQL (TiDB Cloud)** with secure authentication, session handling, and email notifications. The project is deployed on **Render** and provides both **Student** and **Staff** login functionality with real-time book borrowing and returning features.

🔗 **Live Demo:**
[https://library-managment-system-1-rs4e.onrender.com](https://library-managment-system-1-rs4e.onrender.com)

---

## 🚀 Features

### 👨‍🎓 Student

* Register & Login (Password encrypted using bcrypt)
* View books by genre
* Borrow books
* Return books
* Email confirmation on borrowing with due date and fine rules
* Session-based authentication

### 👩‍🏫 Staff

* Staff Login
* Add new books
* Delete books
* View borrowed books
* Manage availability status

### 📩 Email System

* Automatic email sent on successful borrowing
* Shows issue date, return date, and fine policy (₹10/day late fee)

### 🔐 Security

* Password hashing using **bcrypt**
* Session management using **express-session**
* Environment variables for sensitive credentials

---

## 🛠 Tech Stack

### Frontend

* HTML5
* CSS3
* JavaScript
* Tailwind CSS

### Backend

* Node.js
* Express.js
* MySQL2
* TiDB Cloud (Serverless MySQL)
* Nodemailer (Email service)
* bcrypt (Password encryption)
* express-session (Session handling)
* dotenv (Environment variables)

### Hosting

* Backend: Render
* Database: TiDB Cloud
* Email: Gmail SMTP

---

## 📂 Project Structure

```
Library-Management-System
│
├── backend
│   ├── server.js
│   ├── .env
│
├── frontend
│   └── public
│       ├── index.html
│       ├── login.html
│       ├── register.html
│       └── ...
│
└── README.md
```

---

## ⚙️ Environment Variables (.env)

Create a `.env` file in the backend folder and add:

```
PORT=5000

SESSION_SECRET=your_secret_key

EMAIL_USER=your_gmail@gmail.com
EMAIL_PASS=your_app_password

TIDB_HOST=your_tidb_host
TIDB_USER=your_tidb_username
TIDB_PASSWORD=your_tidb_password
TIDB_DATABASE=your_database_name
TIDB_PORT=4000
```

---

## ▶️ How to Run Locally

1. Clone the repository

```bash
git clone https://github.com/yourusername/Library-Management-System.git
```

2. Install dependencies

```bash
cd backend
npm install
```

3. Start server

```bash
node server.js
```

4. Open browser:

```
http://localhost:5000
```

---

## 🌐 Deployment

The project is deployed on **Render** using:

* Node.js Web Service
* Auto build from GitHub
* Environment variables set in Render dashboard
* Connected to TiDB Cloud database

Live URL:
👉 [https://library-managment-system-1-rs4e.onrender.com](https://library-managment-system-1-rs4e.onrender.com)

---

## 📌 Future Enhancements

* Online fine payment gateway
* Book reservation system
* Admin dashboard analytics
* JWT authentication
* Mobile responsive UI improvements

---

## 👤 Author

**Anvith C Bhagavath**
Computer and Communication Student
Full Stack Developer

---

## 📜 License

This project is open-source and free to use for educational purposes.

---

⭐ If you like this project, please give it a star on GitHub!
