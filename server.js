const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const multer = require('multer');

const app = express();
const PORT = process.env.PORT || 3001;

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadPath = 'uploads/';
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: function (req, file, cb) {
    // Create unique filename with timestamp
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage: storage,
  fileFilter: function (req, file, cb) {
    // Accept images only
    if (!file.originalname.match(/\.(jpg|jpeg|png|gif)$/)) {
      return cb(new Error('Only image files are allowed!'), false);
    }
    cb(null, true);
  }
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Data file paths
const DATA_FILE = path.join(__dirname, 'data', 'housePlans.json');
const AUTH_FILE = path.join(__dirname, 'data', 'auth.json');

// Ensure data directory exists
if (!fs.existsSync(path.dirname(DATA_FILE))) {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
}

// Ensure auth file exists with default credentials
if (!fs.existsSync(AUTH_FILE)) {
  const defaultAuth = {
    username: 'admin',
    password: 'password123'
  };
  fs.writeFileSync(AUTH_FILE, JSON.stringify(defaultAuth, null, 2));
}

// Read house plans from file
function readHousePlans() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const data = fs.readFileSync(DATA_FILE, 'utf8');
      return JSON.parse(data);
    }
  } catch (error) {
    console.error('Error reading house plans:', error);
  }
  
  // Return default data if file doesn't exist or is invalid
  return [
    {
      id: 1,
      title: "Modern Family Home",
      description: "Spacious 4-bedroom modern home with open plan living",
      stories: 2,
      floors: [
        {
          name: "Ground Floor",
          area: 120,
          rooms: ["Kitchen", "Lounge", "Dining", "Garage", "Laundry", "Bathroom"]
        },
        {
          name: "First Floor",
          area: 100,
          rooms: ["Bedroom", "Bedroom", "Bedroom", "Bedroom", "Bathroom", "Study"]
        }
      ],
      totalArea: 220,
      dimensions: "15m x 20m",
      price: 25000,
      images: ["/uploads/sample-house-1.jpg", "/uploads/sample-house-2.jpg"],
      featured: true,
      bedrooms: 4,
      bathrooms: 2
    },
    {
      id: 2,
      title: "Cozy Cottage",
      description: "Charming 2-bedroom cottage with rustic appeal",
      stories: 1,
      floors: [
        {
          name: "Ground Floor",
          area: 120,
          rooms: ["Bedroom", "Bedroom", "Bathroom", "Kitchen", "Lounge", "Dining"]
        }
      ],
      totalArea: 120,
      dimensions: "12m x 10m",
      price: 15000,
      images: ["/uploads/sample-house-2.jpg", "/uploads/sample-house-1.jpg"],
      featured: true,
      bedrooms: 2,
      bathrooms: 1
    }
  ];
}

// Write house plans to file
function writeHousePlans(plans) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(plans, null, 2));
    return true;
  } catch (error) {
    console.error('Error writing house plans:', error);
    return false;
  }
}

// Read auth credentials
function readAuth() {
  try {
    if (fs.existsSync(AUTH_FILE)) {
      const data = fs.readFileSync(AUTH_FILE, 'utf8');
      return JSON.parse(data);
    }
  } catch (error) {
    console.error('Error reading auth file:', error);
  }
  return { username: 'admin', password: 'password123' };
}

// API Routes
app.get('/api/plans', (req, res) => {
  try {
    const plans = readHousePlans();
    res.json(plans);
  } catch (error) {
    console.error('Error getting plans:', error);
    res.status(500).send('Error retrieving plans');
  }
});

app.get('/api/plans/featured', (req, res) => {
  try {
    const plans = readHousePlans();
    const featured = plans.filter(plan => plan.featured);
    res.json(featured);
  } catch (error) {
    console.error('Error getting featured plans:', error);
    res.status(500).send('Error retrieving featured plans');
  }
});

app.get('/api/plans/:id', (req, res) => {
  try {
    const plans = readHousePlans();
    const plan = plans.find(p => p.id === parseInt(req.params.id));
    if (!plan) return res.status(404).send('Plan not found');
    res.json(plan);
  } catch (error) {
    console.error('Error getting plan:', error);
    res.status(500).send('Error retrieving plan');
  }
});

app.post('/api/plans', (req, res) => {
  try {
    const plans = readHousePlans();
    const planData = req.body;
    
    delete planData.id;
    
    const maxId = plans.reduce((max, plan) => {
      const id = parseInt(plan.id);
      return !isNaN(id) && id > max ? id : max;
    }, 0);
     
    const newPlan = {
      id: maxId + 1,
      ...planData
    };
    
    plans.push(newPlan);
    
    if (writeHousePlans(plans)) {
      res.status(201).json(newPlan);
    } else {
      res.status(500).send('Error saving plan');
    }
  } catch (error) {
    console.error('Error adding plan:', error);
    res.status(500).send('Server error while adding plan');
  }
});

app.put('/api/plans/:id', (req, res) => {
  try {
    const plans = readHousePlans();
    const planIndex = plans.findIndex(p => p.id === parseInt(req.params.id));
    
    if (planIndex === -1) return res.status(404).send('Plan not found');
    
    // Remove id from request body to prevent changing the ID
    const { id, ...updates } = req.body;
    
    plans[planIndex] = { ...plans[planIndex], ...updates };
    
    if (writeHousePlans(plans)) {
      res.json(plans[planIndex]);
    } else {
      res.status(500).send('Error updating plan');
    }
  } catch (error) {
    console.error('Error updating plan:', error);
    res.status(500).send('Server error while updating plan');
  }
});

app.delete('/api/plans/:id', (req, res) => {
  try {
    const plans = readHousePlans();
    const planIndex = plans.findIndex(p => p.id === parseInt(req.params.id));
    
    if (planIndex === -1) return res.status(404).send('Plan not found');
    
    const deletedPlan = plans.splice(planIndex, 1)[0];
    
    if (writeHousePlans(plans)) {
      res.json(deletedPlan);
    } else {
      res.status(500).send('Error deleting plan');
    }
  } catch (error) {
    console.error('Error deleting plan:', error);
    res.status(500).send('Server error while deleting plan');
  }
});

app.post('/api/upload', upload.array('images', 10), (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'No files uploaded' });
    }
    
    // Return the paths to the uploaded files
    const imageUrls = req.files.map(file => `/uploads/${file.filename}`);
    
    res.json({ 
      success: true, 
      imageUrls: imageUrls 
    });
  } catch (error) {
    console.error('Error uploading images:', error);
    res.status(500).json({ error: 'Error uploading images' });
  }
});

// Auth routes
app.post('/api/auth/login', (req, res) => {
  try {
    const { username, password } = req.body;
    const authData = readAuth();
    
    if (username === authData.username && password === authData.password) {
      res.json({ success: true, message: 'Login successful' });
    } else {
      res.status(401).json({ success: false, message: 'Invalid credentials' });
    }
  } catch (error) {
    console.error('Error during login:', error);
    res.status(500).json({ success: false, message: 'Server error during login' });
  }
});

app.post('/api/auth/change-password', (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const authData = readAuth();
    
    if (currentPassword === authData.password) {
      const newAuthData = { ...authData, password: newPassword };
      fs.writeFileSync(AUTH_FILE, JSON.stringify(newAuthData, null, 2));
      res.json({ success: true, message: 'Password changed successfully' });
    } else {
      res.status(401).json({ success: false, message: 'Current password is incorrect' });
    }
  } catch (error) {
    console.error('Error changing password:', error);
    res.status(500).json({ success: false, message: 'Server error while changing password' });
  }
});

// Serve the main page
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Serve the admin page (with authentication check)
app.get('/admin', (req, res) => {
  // In a real application, you would check for a session or token
  // For simplicity, we'll just serve the login page and handle auth on the client
  res.sendFile(path.join(__dirname, 'public', 'admin-login.html'));
});

// Serve the admin panel after login
app.get('/admin-panel', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Visit http://localhost:${PORT} to view the website`);
  console.log(`Visit http://localhost:${PORT}/admin for admin login`);
});