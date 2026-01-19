require("dotenv").config();
const express = require("express");
const cors = require("cors");
const bodyParser = require("body-parser");
const path = require("path");
const mysql = require("mysql2");
const bcrypt = require("bcrypt");
const session = require("express-session");
const nodemailer = require("nodemailer");

const app = express();

// --- 1. SET PATHS FIRST ---
const FRONTEND_PUBLIC_PATH = path.join(__dirname, "../frontend/public");

// --- 2. ESSENTIAL MIDDLEWARE (ORDER MATTERS) ---
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(bodyParser.json());

// --- 3. SESSION CONFIGURATION (MUST BE BEFORE ROUTES) ---
app.use(
  session({
    secret: process.env.SESSION_SECRET || "fallback_secret",
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: false, // Set to true only if using HTTPS
      maxAge: 1000 * 60 * 60,
    },
  }),
);

// --- 4. STATIC FILES (With index: false to allow our custom '/' route logic) ---
app.use(express.static(FRONTEND_PUBLIC_PATH, { index: false }));

// PORT: Render usually uses 10000, local uses 5000
const port = process.env.PORT || 5000;

// Email configuration
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

async function sendEmail(to, subject, text) {
  try {
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: to,
      subject: subject,
      text: text,
    });
    console.log("Email sent successfully");
  } catch (error) {
    console.error("Error sending email:", error);
  }
}

// TiDB Cloud Connection
// --- Updated TiDB Cloud Connection ---
const db = mysql.createPool({
  host: process.env.TIDB_HOST,
  user: process.env.TIDB_USER,
  password: process.env.TIDB_PASSWORD,
  database: process.env.TIDB_DATABASE,
  port: process.env.TIDB_PORT || 4000,
  ssl: { minVersion: "TLSv1.2", rejectUnauthorized: true },
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

// Use getConnection to test if the pool is working
db.getConnection((err, connection) => {
  if (err) {
    console.error("TiDB Connection Error:", err);
  } else {
    console.log("Connected to TiDB Cloud database via Pool");
    connection.release(); // Important: release the connection back to the pool
  }
});

// --- AUTHENTICATION ROUTES ---

app.post("/login", (req, res) => {
  const { email, password } = req.body;
  db.query(
    "SELECT * FROM Student WHERE EmailID = ?",
    [email],
    (err, results) => {
      if (err) return res.status(500).json({ message: "Database error" });
      if (results.length === 0)
        return res.status(401).json({ message: "Invalid email or password" });

      const student = results[0];
      bcrypt.compare(password, student.SPassword, (err, isMatch) => {
        if (err) return res.status(500).json({ message: "Error during login" });
        if (!isMatch)
          return res.status(401).json({ message: "Invalid email or password" });

        req.session.isLoggedIn = true;
        req.session.studentId = student.StudentID;
        res.json({
          message: "Login successful",
          studentId: student.StudentID,
          name: student.FullName,
        });
      });
    },
  );
});

app.post("/stafflogin", (req, res) => {
  const { email, password } = req.body;
  db.query(
    "SELECT * FROM staff WHERE Staffemail = ?",
    [email],
    (err, results) => {
      if (err) return res.status(500).json({ message: "Database error" });
      if (results.length === 0)
        return res.status(401).json({ message: "Invalid email or password" });

      const staff = results[0];
      if (password === staff.Staffpass) {
        req.session.isStaffLoggedIn = true;
        req.session.isLoggedIn = true;
        req.session.staffEmail = staff.Staffemail;
        res.json({ message: "Login successful", staffEmail: staff.Staffemail });
      } else {
        return res.status(401).json({ message: "Invalid email or password" });
      }
    },
  );
});

app.post("/register", (req, res) => {
  const { fullName, email, dateOfBirth, phoneNumber, gender, password } =
    req.body;
  db.query(
    "SELECT * FROM Student WHERE EmailID = ?",
    [email],
    (err, results) => {
      if (err) return res.status(500).json({ message: "Database error" });
      if (results.length > 0)
        return res.status(400).json({ message: "Email already registered" });

      bcrypt.hash(password, 10, (err, hashedPassword) => {
        if (err)
          return res.status(500).json({ message: "Error hashing password" });
        db.query(
          "INSERT INTO Student (FullName, EmailID, DateOfBirth, PhoneNumber, Gender, SPassword) VALUES (?, ?, ?, ?, ?, ?)",
          [fullName, email, dateOfBirth, phoneNumber, gender, hashedPassword],
          (err, result) => {
            if (err) {
              console.error("Registration SQL Error:", err);
              return res
                .status(500)
                .json({ message: "Database error during registration" });
            }
            res.json({
              message: "Registration successful",
              studentId: result.insertId,
            });
          },
        );
      });
    },
  );
});

// --- BOOK MANAGEMENT ---
app.post("/addBook", (req, res) => {
  // Destructure 'BookCover' (or 'cover') from the request body
  const { ISBN, title, author, genre, status, coverUrl } = req.body;
  const sql = `INSERT INTO Book (BookISBN, BookTitle, Author, Genre, Status, BookCover) 
               VALUES (?, ?, ?, ?, ?, ?)`;
  // If coverUrl is empty, we provide a default image path
  // Replace the old finalCover line with this:
  const finalCover =
    coverUrl && coverUrl.trim() !== "" ? coverUrl : "borrow.jpg";
  db.query(sql, [ISBN, title, author, genre, status, finalCover], (err) => {
    if (err) {
      console.error("Error adding book:", err);
      return res.status(500).json({ error: "Failed to add book" });
    }
    res.status(200).json({ message: "Book added successfully!" });
  });
});
app.post("/delete-book", (req, res) => {
  const { bookISBN, bookTitle } = req.body;
  db.query(
    "DELETE FROM Book WHERE BookISBN = ? AND BookTitle = ?",
    [bookISBN, bookTitle],
    (err, result) => {
      if (err) return res.status(500).json({ message: "Database error" });
      res.json({ success: true, message: "Book deleted successfully" });
    },
  );
});
app.post("/api/borrow", (req, res) => {
  const { studentID, bookISBN } = req.body;
  console.log(`Student ${studentID} is trying to borrow Book ${bookISBN}`);

  db.query(
    "SELECT Genre, Status FROM Book WHERE BookISBN = ?",
    [bookISBN],
    (err, bookRows) => {
      if (err) {
        console.error("Error fetching book:", err);
        return res
          .status(500)
          .json({ message: "Server error. Please try again." });
      }

      if (bookRows.length === 0) {
        return res.status(404).json({ message: "Book not found." });
      }

      const { Genre, Status } = bookRows[0];

      if (Status === "borrowed") {
        return res
          .status(400)
          .json({ message: "This book is already borrowed." });
      }

      // First get student's email
      db.query(
        "SELECT EmailID FROM Student WHERE StudentID = ?",
        [studentID],
        (err, studentRows) => {
          if (err) {
            console.error("Error fetching student email:", err);
            return res
              .status(500)
              .json({ message: "Server error. Please try again." });
          }

          if (studentRows.length === 0) {
            return res.status(404).json({ message: "Student not found." });
          }

          const studentEmail = studentRows[0].EmailID;

          db.query(
            "INSERT INTO Borrow (StudentID, BookISBN, BorrowDate, ReturnDate) VALUES (?, ?, CURDATE(), DATE_ADD(CURDATE(), INTERVAL 15 DAY))",
            [studentID, bookISBN],
            (err, result) => {
              if (err) {
                console.error("Error inserting borrow record:", err);
                return res
                  .status(500)
                  .json({ message: "Server error during borrow." });
              }

              db.query(
                "INSERT INTO Payment (Amount, DueDate, PaymentDate, StudentID) VALUES (NULL, DATE_ADD(CURDATE(), INTERVAL 15 DAY), NULL, ?)",
                [studentID],
                (err, paymentResult) => {
                  if (err) {
                    console.error("Error inserting payment record:", err);
                    return res
                      .status(500)
                      .json({ message: "Error inserting payment record." });
                  }

                  db.query(
                    "UPDATE Book SET Status = 'borrowed' WHERE BookISBN = ?",
                    [bookISBN],
                    (err, result) => {
                      if (err) {
                        console.error("Error updating book status:", err);
                        return res
                          .status(500)
                          .json({ message: "Error updating book status." });
                      }

                      db.query(
                        "SELECT CURDATE() AS issueDate, DATE_ADD(CURDATE(), INTERVAL 15 DAY) AS returnDate",
                        (err, dateResult) => {
                          if (err) {
                            console.error("Error fetching dates:", err);
                            return res
                              .status(500)
                              .json({ message: "Error fetching dates." });
                          }

                          const { issueDate, returnDate } = dateResult[0];

                          // Get book title for email
                          db.query(
                            "SELECT BookTitle FROM Book WHERE BookISBN = ?",
                            [bookISBN],
                            (err, bookTitleResult) => {
                              if (err) {
                                console.error(
                                  "Error fetching book title:",
                                  err,
                                );
                                return res.status(500).json({
                                  message: "Error fetching book title.",
                                });
                              }

                              const bookTitle = bookTitleResult[0].BookTitle;

                              // Send email to student
                              const emailSubject =
                                "Library Book Borrowed - Important Information";
                              const emailText = `
Dear Student,

You have successfully borrowed the book "${bookTitle}" from the library.

Book Details:
- Book Title: ${bookTitle}
- Issue Date: ${issueDate}
- Return Date: ${returnDate}

Important Note: INR 10 will be charged per day by the librarian if the book is not returned after the return date and fine adds up subsequently.

Please ensure to return the book on or before the return date to avoid any late fees.

Best regards,
Library Management System
`;

                              sendEmail(studentEmail, emailSubject, emailText);

                              res.status(200).json({
                                message: "Book successfully borrowed! ",
                                bookISBN,
                                issueDate,
                                returnDate,
                                lateFeeNote:
                                  "Check ur confirmation email and an  amount of INR 10 will be charged per day if you fail to return it on the specified date.",
                              });
                            },
                          );
                        },
                      );
                    },
                  );
                },
              );
            },
          );
        },
      );
    },
  );
});
app.post("/api/return-book", (req, res) => {
  const { bookISBN, bookTitle } = req.body;

  if (!bookISBN || !bookTitle) {
    return res
      .status(400)
      .json({ message: "BookISBN and BookTitle are required." });
  }

  // Step 1: Update book status to 'available'
  db.query(
    "UPDATE Book SET Status = 'available' WHERE BookISBN = ? AND BookTitle = ?",
    [bookISBN, bookTitle],
    (err, updateResult) => {
      if (err) {
        console.error("Error updating book status:", err);
        return res.status(500).json({ message: "Error updating book status." });
      }

      if (updateResult.affectedRows === 0) {
        return res
          .status(404)
          .json({ message: "Book not found or already available." });
      }

      // Step 2: Delete the borrow record for this book
      db.query(
        "DELETE FROM Borrow WHERE BookISBN = ?",
        [bookISBN],
        (err, deleteResult) => {
          if (err) {
            console.error("Error deleting borrow record:", err);
            return res
              .status(500)
              .json({ message: "Error deleting borrow record." });
          }

          res.status(200).json({ message: "Book successfully returned." });
        },
      );
    },
  );
});

// Add this route to server.js
app.get("/api/genre/:genre", (req, res) => {
  const genre = req.params.genre;

  const query = `SELECT BookTitle, BookCover, Status, BookISBN FROM Book WHERE LOWER(Genre) = LOWER(?)`;

  db.query(query, [genre], (err, results) => {
    if (err) {
      console.error("Error fetching books by genre:", err);
      return res.status(500).json({ message: "Database error" });
    }

    if (results.length === 0) {
      return res
        .status(404)
        .json({ message: `No books found for genre: ${genre}` });
    }

    res.json(results);
  });
});

app.get("/api/books", (req, res) => {
  db.query("SELECT * FROM Book", (err, results) => {
    if (err) return res.status(500).json({ error: "Failed to fetch" });
    res.json(results);
  });
});
app.get("/api/borrowed-books", (req, res) => {
  const query = `
      SELECT Borrow.borrowID, Borrow.studentID, Borrow.bookISBN, Book.bookTitle, 
             Borrow.borrowDate, Borrow.returnDate
      FROM Borrow
      JOIN Book ON Borrow.bookISBN = Book.bookISBN
    `;
  db.query(query, (err, results) => {
    if (err) {
      console.error("Error fetching borrowed books:", err);
      return res.status(500).json({ error: "Failed to fetch borrowed books" });
    }
    res.json(results);
  });
});

// --- PROTECTED ROUTES & REDIRECTS ---

app.get("/", (req, res) => {
  if (req.session && req.session.isLoggedIn) {
    res.sendFile(path.join(FRONTEND_PUBLIC_PATH, "index.html"));
  } else {
    res.redirect("/login.html");
  }
});

app.get("/index.html", (req, res) => {
  if (req.session && req.session.isLoggedIn) {
    res.sendFile(path.join(FRONTEND_PUBLIC_PATH, "index.html"));
  } else {
    res.redirect("/login.html");
  }
});

app.post("/logout", (req, res) => {
  req.session.destroy(() => {
    res.clearCookie("connect.sid");
    res.json({ message: "Logged out successfully" });
  });
});

app.listen(port, '0.0.0.0', () => {
  console.log(`Server running on port ${port}`);
});
