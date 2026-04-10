const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
app.use(express.json());
app.use(cors());

const JWT_SECRET = 'jane_secret_key';

mongoose.connect('mongodb://localhost:27017/maleniaaa')
  .then(() => console.log('Connected to MongoDB (JANE)'))
  .catch(err => console.error('MongoDB connection error:', err));

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  bio: { type: String, default: 'Hey there! I am using JANE.' },
  profilePic: { type: String, default: '' },
  friends: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  requestsReceived: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  requestsSent: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  blockedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  notInterestedPosts: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Post' }],
  acceptedMessageRequests: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  stories: [{
    url: String,
    mediaType: { type: String, enum: ['image', 'video'], default: 'image' },
    timestamp: { type: Date, default: Date.now }
  }]
});

const User = mongoose.model('User', userSchema);

const postSchema = new mongoose.Schema({
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  authorName: String,
  content: { type: String, required: true },
  url: String,
  mediaType: { type: String, enum: ['image', 'video'], default: 'image' },
  visibility: { type: String, enum: ['public', 'friends', 'private'], default: 'public' },
  likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  comments: [{
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    userName: String,
    text: String,
    likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    replies: [{
      user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      userName: String,
      text: String,
      timestamp: { type: Date, default: Date.now }
    }],
    timestamp: { type: Date, default: Date.now }
  }],
  timestamp: { type: Date, default: Date.now }
});

const Post = mongoose.model('Post', postSchema);

const messageSchema = new mongoose.Schema({
  sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  receiver: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  text: { type: String, required: true },
  timestamp: { type: Date, default: Date.now }
});

const Message = mongoose.model('Message', messageSchema);

// Auth Endpoints
app.post('/api/register', async (req, res) => {
  const { name, email, password } = req.body;
  try {
    const existing = await User.findOne({ email });
    if (existing) return res.status(400).json({ message: "User already exists" });
    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = new User({ name, email, password: hashedPassword });
    await newUser.save();
    res.status(201).json({ message: "User created" });
  } catch (error) { res.status(500).json({ error: error.message }); }
});

app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ message: "User not found" });
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ message: "Invalid credentials" });
    const token = jwt.sign({ id: user._id }, JWT_SECRET);
    res.json({ token, user: { id: user._id, name: user.name, email: user.email, bio: user.bio, profilePic: user.profilePic } });
  } catch (error) { res.status(500).json({ error: error.message }); }
});

// User Profile Endpoints
app.get('/api/user/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
      .populate('friends', 'name profilePic bio')
      .populate('blockedUsers', 'name')
      .select('-password');
    res.json(user);
  } catch (error) { res.status(404).json({ message: "User not found" }); }
});

app.post('/api/user/update-profile', async (req, res) => {
  const { userId, bio, profilePic } = req.body;
  try {
    const user = await User.findByIdAndUpdate(userId, { bio, profilePic }, { new: true }).select('-password');
    res.json(user);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

app.post('/api/user/block', async (req, res) => {
  const { userId, blockId } = req.body;
  try {
    const user = await User.findById(userId);
    const index = user.blockedUsers.indexOf(blockId);
    if (index === -1) user.blockedUsers.push(blockId);
    else user.blockedUsers.splice(index, 1);
    await user.save();
    res.json(user);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

// Search Endpoint
app.get('/api/users/search', async (req, res) => {
  const { name, currentUserId } = req.query;
  try {
    const currentUser = await User.findById(currentUserId);
    const users = await User.find({ 
      name: { $regex: name, $options: 'i' },
      _id: { $nin: currentUser.blockedUsers } 
    }).select('name bio profilePic');
    res.json(users);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

// Post Endpoints
app.get('/api/posts', async (req, res) => {
  const { userId } = req.query;
  try {
    let query = { visibility: 'public' };
    
    if (userId) {
      const user = await User.findById(userId);
      if (user) {
        const friendIds = user.friends.map(f => f.toString());
        const blockedByMe = user.blockedUsers.map(u => u.toString());
        
        // Find users who have blocked me
        const blockedMe = await User.find({ blockedUsers: userId }).select('_id');
        const blockedMeIds = blockedMe.map(u => u._id.toString());
        
        const excludeUsers = [...blockedByMe, ...blockedMeIds];
        const excludePosts = user.notInterestedPosts || [];

        query = {
          _id: { $nin: excludePosts },
          author: { $nin: excludeUsers },
          $or: [
            { visibility: 'public' },
            { author: userId },
            { visibility: 'friends', author: { $in: friendIds } }
          ]
        };
      }
    }
    
    const posts = await Post.find(query).sort({ timestamp: -1 });
    res.json(posts);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

app.post('/api/posts/create', async (req, res) => {
  const { author, authorName, content, url, mediaType, visibility } = req.body;
  try {
    const newPost = new Post({ author, authorName, content, url, mediaType, visibility });
    await newPost.save();
    res.status(201).json(newPost);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

app.post('/api/posts/not-interested', async (req, res) => {
  const { userId, postId } = req.body;
  try {
    await User.findByIdAndUpdate(userId, { $addToSet: { notInterestedPosts: postId } });
    res.json({ message: "Post hidden" });
  } catch (error) { res.status(500).json({ error: error.message }); }
});

app.post('/api/posts/like', async (req, res) => {
  const { postId, userId } = req.body;
  try {
    const post = await Post.findById(postId);
    const index = post.likes.indexOf(userId);
    if (index === -1) post.likes.push(userId);
    else post.likes.splice(index, 1);
    await post.save();
    res.json(post);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

app.get('/api/posts/trending', async (req, res) => {
  try {
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const posts = await Post.find({ 
      visibility: 'public', 
      timestamp: { $gte: oneDayAgo } 
    });
    const sortedPosts = posts.sort((a, b) => b.likes.length - a.likes.length).slice(0, 20);
    res.json(sortedPosts);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

app.post('/api/posts/comment', async (req, res) => {
  const { postId, userId, userName, text } = req.body;
  try {
    const post = await Post.findById(postId);
    if (!post) return res.status(404).json({ message: "Post not found" });
    
    post.comments.push({ user: userId, userName, text, likes: [], replies: [] });
    await post.save();
    res.json(post);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

app.post('/api/posts/comment/like', async (req, res) => {
  const { postId, commentId, userId } = req.body;
  try {
    const post = await Post.findById(postId);
    if (!post) return res.status(404).json({ message: "Post not found" });
    
    const comment = post.comments.id(commentId);
    if (!comment) return res.status(404).json({ message: "Comment not found" });

    const index = comment.likes.indexOf(userId);
    if (index === -1) comment.likes.push(userId);
    else comment.likes.splice(index, 1);
    
    await post.save();
    res.json(post);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

app.post('/api/posts/comment/reply', async (req, res) => {
  const { postId, commentId, userId, userName, text } = req.body;
  try {
    const post = await Post.findById(postId);
    if (!post) return res.status(404).json({ message: "Post not found" });

    const comment = post.comments.id(commentId);
    if (!comment) return res.status(404).json({ message: "Comment not found" });

    comment.replies.push({ user: userId, userName, text });
    await post.save();
    res.json(post);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

// Social Endpoints
app.get('/api/users', async (req, res) => {
  const { userId } = req.query;
  try {
    let exclude = [];
    if (userId) {
      const user = await User.findById(userId);
      exclude = user.blockedUsers || [];
      exclude.push(userId);
    }
    const users = await User.find({ _id: { $nin: exclude } }).select('name bio profilePic');
    res.json(users);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

app.post('/api/friend/request', async (req, res) => {
  const { senderId, receiverId } = req.body;
  try {
    const receiver = await User.findById(receiverId);
    if (receiver.blockedUsers.includes(senderId)) return res.status(403).json({ message: "You are blocked" });
    
    await User.findByIdAndUpdate(senderId, { $addToSet: { requestsSent: receiverId } });
    await User.findByIdAndUpdate(receiverId, { $addToSet: { requestsReceived: senderId } });
    res.json({ message: "Request sent" });
  } catch (error) { res.status(500).json({ error: error.message }); }
});

app.post('/api/friend/accept', async (req, res) => {
  const { userId, requesterId } = req.body;
  try {
    const user = await User.findById(userId);
    const requester = await User.findById(requesterId);
    user.requestsReceived = user.requestsReceived.filter(id => id.toString() !== requesterId);
    requester.requestsSent = requester.requestsSent.filter(id => id.toString() !== userId);
    if (!user.friends.includes(requesterId)) user.friends.push(requesterId);
    if (!requester.friends.includes(userId)) requester.friends.push(userId);
    await user.save();
    await requester.save();
    res.json({ message: "Accepted" });
  } catch (error) { res.status(500).json({ error: error.message }); }
});

app.get('/api/social/requests/:userId', async (req, res) => {
  try {
    const user = await User.findById(req.params.userId).populate('requestsReceived', 'name profilePic');
    res.json(user.requestsReceived);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

// Messaging Endpoints
app.post('/api/messages/send', async (req, res) => {
  const { senderId, receiverId, text } = req.body;
  try {
    const sender = await User.findById(senderId);
    const receiver = await User.findById(receiverId);

    if (receiver.blockedUsers.includes(senderId)) return res.status(403).json({ message: "You are blocked" });

    const areFriends = sender.friends.includes(receiverId);
    const isAccepted = receiver.acceptedMessageRequests.includes(senderId) || sender.acceptedMessageRequests.includes(receiverId);

    if (!areFriends && !isAccepted) {
      const existingMsg = await Message.findOne({ sender: senderId, receiver: receiverId });
      if (existingMsg) return res.status(403).json({ message: "Only one message allowed before acceptance or friendship" });
    }

    const newMsg = new Message({ sender: senderId, receiver: receiverId, text });
    await newMsg.save();
    res.status(201).json(newMsg);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

app.post('/api/messages/accept-request', async (req, res) => {
  const { userId, senderId } = req.body;
  try {
    await User.findByIdAndUpdate(userId, { $addToSet: { acceptedMessageRequests: senderId } });
    res.json({ message: "Request accepted" });
  } catch (error) { res.status(500).json({ error: error.message }); }
});

app.get('/api/messages/:u1/:u2', async (req, res) => {
  try {
    const messages = await Message.find({
      $or: [
        { sender: req.params.u1, receiver: req.params.u2 },
        { sender: req.params.u2, receiver: req.params.u1 }
      ]
    }).sort({ timestamp: 1 });
    res.json(messages);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

app.get('/api/messages/requests/:userId', async (req, res) => {
  try {
    const user = await User.findById(req.params.userId);
    // Find unique senders who sent a message but are not friends and not in acceptedMessageRequests
    const pendingSenders = await Message.distinct('sender', { 
      receiver: req.params.userId,
      sender: { $nin: [...user.friends, ...user.acceptedMessageRequests] }
    });
    const senders = await User.find({ _id: { $in: pendingSenders } }).select('name profilePic');
    res.json(senders);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

// Stories Endpoints
app.post('/api/stories/create', async (req, res) => {
  const { userId, url, mediaType } = req.body;
  try {
    const user = await User.findById(userId);
    user.stories.push({ url, mediaType: mediaType || 'image' });
    await user.save();
    res.status(201).json(user.stories);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

app.get('/api/stories', async (req, res) => {
  try {
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const users = await User.find({ "stories.timestamp": { $gte: oneDayAgo } }).select('name profilePic stories');
    res.json(users);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

const PORT = 5001;
app.listen(PORT, () => console.log(`JANE Server running on port ${PORT}`));
