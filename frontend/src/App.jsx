import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { BrowserRouter as Router, Routes, Route, Link, useNavigate, useParams } from 'react-router-dom';
import './App.css';

const API_URL = 'http://localhost:5001/api';

function Navbar({ user, logout }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const navigate = useNavigate();

  const handleSearch = async (e) => {
    const val = e.target.value;
    setSearchTerm(val);
    if (val.length > 1) {
      const res = await axios.get(`${API_URL}/users/search?name=${val}&currentUserId=${user?.id}`);
      setSearchResults(res.data);
    } else {
      setSearchResults([]);
    }
  };

  const profileImg = user?.profilePic || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user?.name}`;
  
  return (
    <nav className="navbar">
      <div className="nav-left">
        <Link to="/" className="brand">JANE'S APP</Link>
        <div className="search-container">
          <input 
            type="text" 
            placeholder="Search friends..." 
            value={searchTerm} 
            onChange={handleSearch} 
            className="search-input"
          />
          {searchResults.length > 0 && (
            <div className="search-results glass">
              {searchResults.map(u => (
                <Link key={u._id} to={`/profile/${u._id}`} onClick={() => {setSearchTerm(''); setSearchResults([]);}} className="search-item">
                  <img src={u.profilePic || `https://api.dicebear.com/7.x/avataaars/svg?seed=${u.name}`} alt="p" />
                  <span>{u.name}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="nav-links">
        {user ? (
          <>
            <Link to="/">Feed</Link>
            <Link to="/trending">Trending</Link>
            <Link to="/messenger">Messages</Link>
            <Link to="/users">Discover</Link>
            <Link to={`/profile/${user.id}`} className="nav-profile">
              <img src={profileImg} alt="p" className="nav-avatar" />
              <span>{user.name}</span>
            </Link>
            <button onClick={logout} className="btn-link">Logout</button>
          </>
        ) : (
          <Link to="/login">Login</Link>
        )}
      </div>
    </nav>
  );
}

function CommentSection({ post, user, onUpdate }) {
  const [commentText, setCommentText] = useState('');
  const [replyText, setReplyText] = useState({});
  const [showReplyInput, setShowReplyInput] = useState({});

  const addComment = async () => {
    if (!commentText.trim()) return;
    try {
      await axios.post(`${API_URL}/posts/comment`, { 
        postId: post._id, 
        userId: user.id, 
        userName: user.name, 
        text: commentText 
      });
      setCommentText('');
      onUpdate();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to add comment");
    }
  };

  const likeComment = async (commentId) => {
    try {
      await axios.post(`${API_URL}/posts/comment/like`, { postId: post._id, commentId, userId: user.id });
      onUpdate();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to like comment");
    }
  };

  const addReply = async (commentId) => {
    if (!replyText[commentId]?.trim()) return;
    try {
      await axios.post(`${API_URL}/posts/comment/reply`, { 
        postId: post._id, 
        commentId, 
        userId: user.id, 
        userName: user.name, 
        text: replyText[commentId] 
      });
      setReplyText({ ...replyText, [commentId]: '' });
      setShowReplyInput({ ...showReplyInput, [commentId]: false });
      onUpdate();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to add reply");
    }
  };

  return (
    <div className="comment-section">
      <div className="comment-input">
        <input 
          type="text" 
          placeholder="Write a comment..." 
          value={commentText} 
          onChange={e => setCommentText(e.target.value)} 
        />
        <button onClick={addComment}>Send</button>
      </div>
      <div className="comments-list">
        {post.comments?.map(c => (
          <div key={c._id} className="comment-item">
            <div className="comment-main">
              <strong>{c.userName}:</strong> {c.text}
              <div className="comment-actions">
                <button 
                  onClick={() => likeComment(c._id)} 
                  className={c.likes?.some(l => l.toString() === user.id) ? 'liked' : ''}
                >
                  ❤️ {c.likes?.length || 0}
                </button>
                <button onClick={() => setShowReplyInput({ ...showReplyInput, [c._id]: !showReplyInput[c._id] })}>
                  Reply
                </button>
              </div>
            </div>
            {showReplyInput[c._id] && (
              <div className="reply-input">
                <input 
                  type="text" 
                  placeholder="Reply..." 
                  value={replyText[c._id] || ''} 
                  onChange={e => setReplyText({ ...replyText, [c._id]: e.target.value })} 
                />
                <button onClick={() => addReply(c._id)}>Reply</button>
              </div>
            )}
            <div className="replies-list">
              {c.replies?.map((r, i) => (
                <div key={i} className="reply-item">
                  <strong>{r.userName}:</strong> {r.text}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Messenger({ user }) {
  const [friends, setFriends] = useState([]);
  const [requests, setRequests] = useState([]);
  const [selectedChat, setSelectedChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [activeTab, setActiveTab] = useState('friends');

  const fetchData = async () => {
    const resSocial = await axios.get(`${API_URL}/user/${user.id}`);
    setFriends(resSocial.data.friends);
    const resReq = await axios.get(`${API_URL}/messages/requests/${user.id}`);
    setRequests(resReq.data);
  };

  useEffect(() => { fetchData(); }, [user.id]);

  useEffect(() => {
    if (selectedChat) {
      const interval = setInterval(() => {
        axios.get(`${API_URL}/messages/${user.id}/${selectedChat._id}`).then(res => setMessages(res.data));
      }, 2000);
      return () => clearInterval(interval);
    }
  }, [selectedChat, user.id]);

  const sendMessage = async () => {
    if (!text.trim()) return;
    try {
      await axios.post(`${API_URL}/messages/send`, { senderId: user.id, receiverId: selectedChat._id, text });
      setText('');
      fetchData();
    } catch (err) { alert(err.response?.data?.message || "Error"); }
  };

  const acceptRequest = async (senderId) => {
    await axios.post(`${API_URL}/messages/accept-request`, { userId: user.id, senderId });
    fetchData();
    alert("Chat request accepted!");
  };

  return (
    <div className="messenger-container glass">
      <div className="messenger-sidebar">
        <div className="tabs">
          <button className={activeTab === 'friends' ? 'active' : ''} onClick={() => setActiveTab('friends')}>Friends</button>
          <button className={activeTab === 'requests' ? 'active' : ''} onClick={() => setActiveTab('requests')}>Requests ({requests.length})</button>
        </div>
        <div className="chat-list">
          {(activeTab === 'friends' ? friends : requests).map(u => (
            <div key={u._id} onClick={() => setSelectedChat(u)} className={`chat-item ${selectedChat?._id === u._id ? 'active' : ''}`}>
              <img src={u.profilePic || `https://api.dicebear.com/7.x/avataaars/svg?seed=${u.name}`} alt="p" />
              <span>{u.name}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="messenger-main">
        {selectedChat ? (
          <>
            <div className="chat-header">
              <h3>{selectedChat.name}</h3>
              {activeTab === 'requests' && (
                <button onClick={() => acceptRequest(selectedChat._id)} className="btn-small">Accept Request</button>
              )}
            </div>
            <div className="messages-box">
              {messages.map((m, i) => (
                <div key={i} className={`msg ${m.sender === user.id ? 'sent' : 'received'}`}>{m.text}</div>
              ))}
            </div>
            <div className="chat-input-area">
              <input type="text" value={text} onChange={e => setText(e.target.value)} placeholder="Type a message..." />
              <button onClick={sendMessage}>Send</button>
            </div>
          </>
        ) : <div className="no-chat">Select a conversation</div>}
      </div>
    </div>
  );
}

function Trending({ user }) {
  const [posts, setPosts] = useState([]);

  const fetchTrending = async () => {
    const res = await axios.get(`${API_URL}/posts/trending`);
    setPosts(res.data);
  };

  useEffect(() => { fetchTrending(); }, []);

  const likePost = async (postId) => {
    await axios.post(`${API_URL}/posts/like`, { postId, userId: user.id });
    fetchTrending();
  };

  return (
    <div className="feed-container">
      <h2>Trending (Last 24h)</h2>
      {posts.map(post => (
        <div key={post._id} className="card post glass">
          <div className="post-header">
            <Link to={`/profile/${post.author}`}><strong>{post.authorName}</strong></Link>
          </div>
          <p className="post-content">{post.content}</p>
          {post.url && (
            post.mediaType === 'video' ? 
            <video src={post.url} controls className="post-image" /> :
            <img src={post.url} alt="post" className="post-image" />
          )}
          <div className="post-actions">
            <button 
              onClick={() => likePost(post._id)}
              className={post.likes?.some(l => l.toString() === user.id) ? 'liked' : ''}
            >
              ❤️ {post.likes.length}
            </button>
          </div>
          <CommentSection post={post} user={user} onUpdate={fetchTrending} />
        </div>
      ))}
    </div>
  );
}

function Login({ setUser }) {
  const [isLogin, setIsLogin] = useState(true);
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (isLogin) {
        const res = await axios.post(`${API_URL}/login`, { email: form.email, password: form.password });
        setUser(res.data.user);
        navigate('/');
      } else {
        await axios.post(`${API_URL}/register`, form);
        alert('Registered! Please login.');
        setIsLogin(true);
      }
    } catch (err) { alert(err.response?.data?.message || 'Error'); }
  };

  return (
    <div className="auth-container">
      <div className="card glass">
        <h2>{isLogin ? 'Login to JANE' : 'Join JANE'}</h2>
        <form onSubmit={handleSubmit}>
          {!isLogin && <input type="text" placeholder="Name" required onChange={e => setForm({...form, name: e.target.value})} />}
          <input type="email" placeholder="Email" required onChange={e => setForm({...form, email: e.target.value})} />
          <input type="password" placeholder="Password" required onChange={e => setForm({...form, password: e.target.value})} />
          <button type="submit" className="btn-primary">{isLogin ? 'Login' : 'Sign Up'}</button>
        </form>
        <button className="btn-toggle" onClick={() => setIsLogin(!isLogin)}>
          {isLogin ? "Need an account? Register" : "Have an account? Login"}
        </button>
      </div>
    </div>
  );
}

function Stories({ user }) {
  const [usersWithStories, setUsersWithStories] = useState([]);
  const [showStoryModal, setShowStoryModal] = useState(null);
  const [newStoryUrl, setNewStoryUrl] = useState('');
  const [mediaType, setMediaType] = useState('image');

  const fetchStories = async () => {
    const res = await axios.get(`${API_URL}/stories`);
    setUsersWithStories(res.data);
  };

  useEffect(() => { fetchStories(); }, []);

  const addStory = async () => {
    if (!newStoryUrl.trim()) return;
    try {
      await axios.post(`${API_URL}/stories/create`, { userId: user.id, url: newStoryUrl, mediaType });
      setNewStoryUrl('');
      fetchStories();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to upload story");
    }
  };

  return (
    <div className="stories-container glass">
      <div className="add-story">
        <select value={mediaType} onChange={e => setMediaType(e.target.value)}>
          <option value="image">Image</option>
          <option value="video">Video</option>
        </select>
        <input 
          type="text" 
          placeholder="Story Media URL..." 
          value={newStoryUrl} 
          onChange={e => setNewStoryUrl(e.target.value)} 
        />
        <button onClick={addStory} className="btn-add-story">+</button>
      </div>
      <div className="stories-list">
        {usersWithStories.map(u => (
          <div key={u._id} className="story-item" onClick={() => setShowStoryModal(u)}>
            <img src={u.profilePic || `https://api.dicebear.com/7.x/avataaars/svg?seed=${u.name}`} alt="s" className="story-avatar" />
            <span className="story-name">{u.name}</span>
          </div>
        ))}
      </div>

      {showStoryModal && (
        <div className="modal-overlay" onClick={() => setShowStoryModal(null)}>
          <div className="modal-content glass" onClick={e => e.stopPropagation()}>
            <h3>{showStoryModal.name}'s Stories</h3>
            <div className="story-viewer">
              {showStoryModal.stories.map((s, i) => (
                s.mediaType === 'video' ? 
                <video key={i} src={s.url} controls className="story-full-img" /> :
                <img key={i} src={s.url} alt="story" className="story-full-img" />
              ))}
            </div>
            <button onClick={() => setShowStoryModal(null)} className="btn-close">Close</button>
          </div>
        </div>
      )}
    </div>
  );
}

function FriendRequests({ user, refreshTrigger }) {
  const [requests, setRequests] = useState([]);
  
  const fetchRequests = async () => {
    if (!user) return;
    const res = await axios.get(`${API_URL}/social/requests/${user.id}`);
    setRequests(res.data);
  };

  useEffect(() => { fetchRequests(); }, [user, refreshTrigger]);

  const accept = async (requesterId) => {
    await axios.post(`${API_URL}/friend/accept`, { userId: user.id, requesterId });
    fetchRequests();
    alert('Friend Request Accepted!');
  };

  if (requests.length === 0) return null;

  return (
    <div className="card glass friend-requests">
      <h3>Friend Requests</h3>
      {requests.map(r => (
        <div key={r._id} className="request-item">
          <img src={r.profilePic || `https://api.dicebear.com/7.x/avataaars/svg?seed=${r.name}`} alt="r" className="avatar" />
          <span>{r.name}</span>
          <button onClick={() => accept(r._id)} className="btn-small">Accept</button>
        </div>
      ))}
    </div>
  );
}

function Feed({ user }) {
  const [posts, setPosts] = useState([]);
  const [content, setContent] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaType, setMediaType] = useState('image');
  const [visibility, setVisibility] = useState('public');
  const [refresh, setRefresh] = useState(0);

  const fetchPosts = async () => {
    const res = await axios.get(`${API_URL}/posts?userId=${user.id}`);
    setPosts(res.data);
  };

  useEffect(() => { fetchPosts(); }, [refresh, user.id]);

  const createPost = async () => {
    if (!content.trim()) return;
    try {
      await axios.post(`${API_URL}/posts/create`, { 
        author: user.id, 
        authorName: user.name, 
        content, 
        url: mediaUrl,
        mediaType,
        visibility
      });
      setContent('');
      setMediaUrl('');
      setRefresh(prev => prev + 1);
    } catch (err) {
      alert("Failed to create post");
    }
  };

  const likePost = async (postId) => {
    await axios.post(`${API_URL}/posts/like`, { postId, userId: user.id });
    fetchPosts();
  };

  const notInterested = async (postId) => {
    await axios.post(`${API_URL}/posts/not-interested`, { userId: user.id, postId });
    setRefresh(prev => prev + 1);
  };

  return (
    <div className="feed-container">
      <Stories user={user} />
      <FriendRequests user={user} refreshTrigger={refresh} />
      <div className="card create-post glass">
        <textarea placeholder="What's on your mind, JANE?" value={content} onChange={e => setContent(e.target.value)} />
        <div className="post-media-input">
          <select value={mediaType} onChange={e => setMediaType(e.target.value)}>
            <option value="image">Image</option>
            <option value="video">Video</option>
          </select>
          <select value={visibility} onChange={e => setVisibility(e.target.value)}>
            <option value="public">Public</option>
            <option value="friends">Friends Only</option>
            <option value="private">Private</option>
          </select>
          <input type="text" placeholder="Media URL (optional)" value={mediaUrl} onChange={e => setMediaUrl(e.target.value)} />
        </div>
        <button onClick={createPost} className="btn-primary">Post</button>
      </div>
      {posts.map(post => (
        <div key={post._id} className="card post glass">
          <div className="post-header">
            <Link to={`/profile/${post.author}`}><strong>{post.authorName}</strong></Link>
            <button onClick={() => notInterested(post._id)} className="btn-x">×</button>
          </div>
          <p className="post-content">{post.content}</p>
          {post.url && (
            post.mediaType === 'video' ? 
            <video src={post.url} controls className="post-image" /> :
            <img src={post.url} alt="post" className="post-image" />
          )}
          <div className="post-actions">
            <button 
              onClick={() => likePost(post._id)} 
              className={post.likes?.some(l => l.toString() === user.id) ? 'liked' : ''}
            >
              ❤️ {post.likes.length}
            </button>
          </div>
          <CommentSection post={post} user={user} onUpdate={fetchPosts} />
        </div>
      ))}
    </div>
  );
}

function Discover({ user }) {
  const [users, setUsers] = useState([]);
  useEffect(() => {
    axios.get(`${API_URL}/users?userId=${user.id}`).then(res => setUsers(res.data.filter(u => u._id !== user.id)));
  }, [user.id]);

  const sendRequest = async (receiverId) => {
    try {
      await axios.post(`${API_URL}/friend/request`, { senderId: user.id, receiverId });
      alert('Request Sent!');
    } catch (err) { alert(err.response?.data?.message || "Error"); }
  };

  return (
    <div className="discover-list">
      <h2>Discover People on JANE</h2>
      <div className="user-grid">
        {users.map(u => (
          <div key={u._id} className="card user-card glass">
            <Link to={`/profile/${u._id}`} className="discover-profile-link">
              <img src={u.profilePic || `https://api.dicebear.com/7.x/avataaars/svg?seed=${u.name}`} alt="avatar" />
              <h3>{u.name}</h3>
            </Link>
            <p>{u.bio}</p>
            <button onClick={() => sendRequest(u._id)} className="btn-small">Add Friend</button>
          </div>
        ))}
      </div>
    </div>
  );
}

function Profile({ currentUser, setUser }) {
  const { id } = useParams();
  const [profile, setProfile] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({ bio: '', profilePic: '' });

  const fetchProfile = async () => {
    const res = await axios.get(`${API_URL}/user/${id}`);
    setProfile(res.data);
    setEditForm({ bio: res.data.bio, profilePic: res.data.profilePic });
  };

  useEffect(() => { fetchProfile(); }, [id]);

  const updateProfile = async () => {
    const res = await axios.post(`${API_URL}/user/update-profile`, { 
      userId: currentUser.id, 
      ...editForm 
    });
    setProfile(res.data);
    setUser({...currentUser, bio: res.data.bio, profilePic: res.data.profilePic});
    setIsEditing(false);
    fetchProfile();
  };

  const blockUser = async () => {
    await axios.post(`${API_URL}/user/block`, { userId: currentUser.id, blockId: id });
    alert("User blocked/unblocked");
    fetchProfile();
  };

  if (!profile) return <div>Loading Profile...</div>;

  const isOwnProfile = currentUser?.id === id;
  const isBlocked = profile.blockedBy?.includes(currentUser.id); // This would need backend population but we can infer from our local data

  return (
    <div className="profile-container">
      <div className="card profile-header glass">
        <img src={profile.profilePic || `https://api.dicebear.com/7.x/avataaars/svg?seed=${profile.name}`} alt="avatar" className="large-avatar" />
        {isEditing ? (
          <div className="edit-form">
            <input type="text" placeholder="Profile Pic URL" value={editForm.profilePic} onChange={e => setEditForm({...editForm, profilePic: e.target.value})} />
            <textarea placeholder="Bio" value={editForm.bio} onChange={e => setEditForm({...editForm, bio: e.target.value})} />
            <button onClick={updateProfile} className="btn-primary">Save Changes</button>
            <button onClick={() => setIsEditing(false)} className="btn-toggle">Cancel</button>
          </div>
        ) : (
          <>
            <h1>{profile.name}</h1>
            <p className="bio">{profile.bio}</p>
            {isOwnProfile ? (
              <button onClick={() => setIsEditing(true)} className="btn-small">Edit Profile</button>
            ) : (
              <button onClick={blockUser} className="btn-small btn-reject">
                {currentUser.blockedUsers?.includes(id) ? 'Unblock' : 'Block User'}
              </button>
            )}
          </>
        )}
      </div>

      <div className="friends-section">
        <h3>Friends ({profile.friends.length})</h3>
        <div className="user-grid">
          {profile.friends.map(f => (
            <div key={f._id} className="card user-card glass">
              <img src={f.profilePic || `https://api.dicebear.com/7.x/avataaars/svg?seed=${f.name}`} alt="f" />
              <Link to={`/profile/${f._id}`}><h4>{f.name}</h4></Link>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function App() {
  const [user, setUser] = useState(null);
  const logout = () => setUser(null);

  return (
    <Router>
      <div className="app-shell">
        <Navbar user={user} logout={logout} />
        <main className="content">
          <Routes>
            <Route path="/" element={user ? <Feed user={user} /> : <Login setUser={setUser} />} />
            <Route path="/login" element={<Login setUser={setUser} />} />
            <Route path="/trending" element={user ? <Trending user={user} /> : <Login setUser={setUser} />} />
            <Route path="/messenger" element={user ? <Messenger user={user} /> : <Login setUser={setUser} />} />
            <Route path="/users" element={user ? <Discover user={user} /> : <Login setUser={setUser} />} />
            <Route path="/profile/:id" element={user ? <Profile currentUser={user} setUser={setUser} /> : <Login setUser={setUser} />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;
