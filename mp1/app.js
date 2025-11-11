const express = require('express');
const mongoose = require('mongoose');
const cookieParser = require('cookie-parser');
const path = require('path');
const userModel = require('./models/users');
const postModel = require('./models/post');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const upload = require('./config/multerconfig');
// const multer = require('multer');


const app = express();

// ---------- Basic Setup ----------
app.set('view engine', 'ejs');
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(cookieParser());

// Home route
app.get('/', (req, res) => {
  res.render('index');
});
app.get("/profile/upload",(req,res)=>{
  res.render("profileupload");
});
app.post("/upload",isLoggedIn, upload.single("image"), async(req,res)=>{
 let user=await userModel.findOne({email: req.user.email});
  user.profilepic=req.file.filename;
  await user.save();
  res.redirect('/profile');
});

// Login page
app.get('/login', (req, res) => {
  res.render('login');
});

app.get('/profile', isLoggedIn, async (req, res) => {
  const user = await userModel
    .findOne({ email: req.user.email })
    .populate('posts'); // get posts data
  res.render('profile', { user });
});

app.get('/like/:id', isLoggedIn, async (req, res) => {
  const post = await postModel
    .findOne({ _id: req.params.id })
    .populate('user'); // get posts data
  
    if(post.likes.indexOf(req.user.userid) ===-1){
      post.likes.push(req.user.userid);
    }
    else{
      post.likes.splice(post.likes.indexOf(req.user.userid), 1);
    }
    await post.save();
    res.redirect('/profile');
});

app.get('/edit/:id', isLoggedIn, async (req, res) => {
  const post = await postModel
    .findOne({ _id: req.params.id })
    .populate('user'); // get posts data
    res.render('edit', { post });
  
});
app.post('/update/:id', isLoggedIn, async (req, res) => {
  const post = await postModel
    .findOneAndUpdate({ _id: req.params.id }, {content:req.body.content})
    .populate('user'); // get posts data
    res.redirect('/profile',);
  
});


app.post('/post', isLoggedIn, async (req, res) => {
  const user = await userModel.findOne({ email: req.user.email });
  const { content } = req.body;

  const post = await postModel.create({
    user: user._id,
    content,
  });

  user.posts.push(post._id);
  await user.save();

  res.redirect('/profile');
});


app.post('/register', async (req, res) => {
  const { email, username, name, age, password } = req.body;

  const existingUser = await userModel.findOne({ email });
  if (existingUser) {
    return res.status(400).send('User already registered');
  }

  bcrypt.genSalt(10, (err, salt) => {
    bcrypt.hash(password, salt, async (err, hash) => {
      if (err) return res.status(500).send('Error hashing password');

      const user = await userModel.create({
        username,
        name,
        age,
        email,
        password: hash,
      });

      const token = jwt.sign(
        { email: user.email, userid: user._id },
        'skey'
      );

      res.cookie('token', token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: false, // true if using HTTPS
      });

      return res.redirect('/profile');
    });
  });
});

// ---------- Login User ----------
app.post('/login', async (req, res) => {
  const { email, password } = req.body;

  const user = await userModel.findOne({ email });
  if (!user) return res.status(400).send('Invalid email or password');

  bcrypt.compare(password, user.password, (err, result) => {
    if (err) return res.status(500).send('Error comparing passwords');

    if (result) {
      const token = jwt.sign(
        { email: user.email, userid: user._id },
        'skey'
      );

      res.cookie('token', token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: false, // true if using HTTPS
      });

      return res.redirect('/profile');
    } else {
      return res.redirect('/login');
    }
  });
});

app.get('/logout', (req, res) => {
  res.clearCookie('token');
  res.redirect('/login');
});

function isLoggedIn(req, res, next) {
  const token = req.cookies.token;

  if (!token) {
    console.log('No token found in cookies');
    return res.redirect('/login');
  }

  jwt.verify(token, 'skey', (err, data) => {
    if (err) {
      console.error('JWT Error:', err.message);
      res.clearCookie('token');
      return res.redirect('/login');
    }

    req.user = data; 
    next();
  });
}

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`✅ Server running on port ${PORT}`));
git