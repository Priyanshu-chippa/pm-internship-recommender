const express = require('express');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');
const path = require('path');

// Initialize Supabase client
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Create Express app
const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Root endpoint
app.get('/', (req, res) => {
  res.json({ message: 'PM Internship Recommender Backend is running and ready for frontend!' });
});

// Debug endpoint to check database
app.get('/debug/tables', async (req, res) => {
  try {
    // Check if internships table exists and get sample data
    const { data: internships, error } = await supabase
      .from('interships')
      .select('*')
      .limit(5);

    if (error) {
      return res.json({ 
        error: error.message,
        details: error,
        message: 'Table might not exist or has permission issues'
      });
    }

    res.json({
      tableExists: true,
      recordCount: internships?.length || 0,
      sampleData: internships || [],
      message: 'Database connection successful'
    });

  } catch (error) {
    res.json({
      error: error.message,
      message: 'Database connection failed'
    });
  }
});

// Helper function to check if any item in candidateItems matches any item in internshipItems
function checkMatch(candidateItems, internshipItems) {
  if (!candidateItems || !internshipItems) return false;
  
  // Convert both to arrays if they aren't already
  const candidateArray = Array.isArray(candidateItems) ? candidateItems : [candidateItems];
  const internshipArray = Array.isArray(internshipItems) ? internshipItems : [internshipItems];
  
  // Check for matches (case-insensitive)
  return candidateArray.some(candidateItem => 
    internshipArray.some(internshipItem => 
      internshipItem.toLowerCase().trim().includes(candidateItem.toLowerCase().trim())
    )
  );
}

// Recommendation endpoint
app.post('/recommend', async (req, res) => {
  try {
    const {
      education_level,
      skills,
      sector_interests,
      location_preference,
      digital_literacy_level,
      first_generation_learner
    } = req.body;

    // Input parsing and normalization
    const candidateSkills = skills ? skills.split(',').map(skill => skill.toLowerCase().trim()) : [];
    const candidateSectors = sector_interests ? sector_interests.split(',').map(sector => sector.toLowerCase().trim()) : [];
    const candidateLocation = location_preference ? location_preference.toLowerCase().trim() : '';
    const candidateEducation = education_level ? education_level.toLowerCase().trim() : '';
    const candidateDigitalLiteracy = digital_literacy_level ? digital_literacy_level.toLowerCase().trim() : '';
    
    // Build candidate keywords based on profile
    const candidateKeywords = [];
    
    if (first_generation_learner) {
      candidateKeywords.push('first-generation');
    }
    
    if (candidateDigitalLiteracy === 'low') {
      candidateKeywords.push('low-digital-literacy');
    }
    
    // Infer location-based keywords
    if (candidateLocation.includes('rural areas') || candidateLocation.includes('rural')) {
      candidateKeywords.push('rural-youth');
    }
    if (candidateLocation.includes('tribal district') || candidateLocation.includes('tribal')) {
      candidateKeywords.push('tribal-youth');
    }
    if (candidateLocation.includes('urban slum') || candidateLocation.includes('slum')) {
      candidateKeywords.push('urban-slum-youth');
    }

    // Fetch all internships from Supabase
    const { data: internships, error } = await supabase
      .from('interships')
      .select('*');

    if (error) {
      return res.status(500).json({ error: 'Failed to fetch internships from database' });
    }

    if (!internships || internships.length === 0) {
      return res.json([]);
    }

    // Define education hierarchy
    const educationHierarchy = {
      'any': 0,
      'high school': 1,
      'undergraduate': 2,
      'postgraduate': 3
    };

    // Score each internship
    const scoredInternships = internships.map(internship => {
      let score = 0;

      // Weight 5 (Critical Match - Target Audience Keywords)
      if (internship.target_audience_keywords) {
        const internshipKeywords = Array.isArray(internship.target_audience_keywords) 
          ? internship.target_audience_keywords.map(k => k.toLowerCase().trim())
          : internship.target_audience_keywords.toLowerCase().trim().split(',').map(k => k.trim());
        
        if (first_generation_learner && internshipKeywords.includes('first-generation')) {
          score += 5;
        }
        
        if (candidateDigitalLiteracy === 'low' && internshipKeywords.includes('low-digital-literacy')) {
          score += 5;
        }
        
        // Location-based keyword matching
        candidateKeywords.forEach(keyword => {
          if (internshipKeywords.includes(keyword)) {
            score += 4;
          }
        });
        
        // General relevance bonus
        if (internshipKeywords.includes('general')) {
          score += 1;
        }
      }

      // Weight 4 (Education Level Match)
      if (internship.education_level_min) {
        const internshipEducation = internship.education_level_min.toLowerCase().trim();
        
        if (candidateEducation === internshipEducation) {
          score += 4;
        } else if (internshipEducation === 'any') {
          score += 2;
        } else {
          const candidateLevel = educationHierarchy[candidateEducation] || 0;
          const internshipLevel = educationHierarchy[internshipEducation] || 0;
          if (candidateLevel > internshipLevel) {
            score += 1;
          }
        }
      }

      // Weight 3.5 (Location Preference Match)
      if (internship.location) {
        const internshipLocation = internship.location.toLowerCase().trim();
        
        if (candidateLocation === 'remote' && internshipLocation.includes('remote')) {
          score += 3.5;
        } else if (internshipLocation.includes(candidateLocation)) {
          score += 3.5;
        } else if (candidateLocation.includes('maharashtra') && internshipLocation.includes('maharashtra')) {
          score += 2;
        } else if (candidateLocation.includes('rural areas') && internshipLocation.includes('rural areas')) {
          score += 2;
        }
      }

      // Weight 3 (Sector Interests Match)
      if (internship.sector && candidateSectors.length > 0) {
        const internshipSectors = Array.isArray(internship.sector) 
          ? internship.sector.map(s => s.toLowerCase().trim())
          : [internship.sector.toLowerCase().trim()];
        
        candidateSectors.forEach(candidateSector => {
          if (checkMatch([candidateSector], internshipSectors)) {
            score += 3;
          }
        });
      }

      // Weight 2.5 (Required Skills Match)
      if (internship.required_skills && candidateSkills.length > 0) {
        const internshipSkills = Array.isArray(internship.required_skills) 
          ? internship.required_skills.map(s => s.toLowerCase().trim())
          : internship.required_skills.toLowerCase().trim().split(',').map(s => s.trim());
        
        candidateSkills.forEach(candidateSkill => {
          if (checkMatch([candidateSkill], internshipSkills)) {
            score += 2.5;
          }
        });
        
        // Bonus 0.5 (Common Foundational Skills)
        if (candidateSkills.some(skill => ['basic computer skills', 'communication'].includes(skill))) {
          if (internshipSkills.some(skill => ['basic computer skills', 'communication'].includes(skill))) {
            score += 0.5;
          }
        }
      }

      return {
        ...internship,
        score
      };
    });

    // Filter, sort, and limit results
    const recommendations = scoredInternships
      .filter(internship => internship.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map(internship => ({
        id: internship.id,
        title: internship.title,
        company: internship.company,
        short_description: internship.short_description,
        location: internship.location,
        stipend: internship.stipend,
        duration: internship.duration,
        education_level_min: internship.education_level_min,
        apply_link: internship.apply_link,
        score: internship.score
      }));

    res.json(recommendations);

  } catch (error) {
    console.error('Error in recommendation endpoint:', error);
    res.status(500).json({ error: 'Internal server error while generating recommendations' });
  }
});

// Start server
const port = process.env.PORT || 5000;
app.listen(port, '0.0.0.0', () => {
  console.log(`PM Internship Recommender Backend server is running on port ${port}`);
});