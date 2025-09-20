// Multi-language support
let currentLanguage = 'en';
let translations = {};

// Load translations
async function loadTranslations(lang) {
    try {
        const response = await fetch(`/i18n/${lang}.json`);
        translations[lang] = await response.json();
        return translations[lang];
    } catch (error) {
        console.error('Failed to load translations:', error);
        return null;
    }
}

// Apply translations to the page
function applyTranslations(lang) {
    const elements = document.querySelectorAll('[data-i18n]');
    elements.forEach(element => {
        const key = element.getAttribute('data-i18n');
        const keys = key.split('.');
        let translation = translations[lang];
        
        for (const k of keys) {
            translation = translation[k];
            if (!translation) break;
        }
        
        if (translation) {
            if (element.tagName === 'OPTION') {
                element.textContent = translation;
            } else {
                element.innerHTML = translation;
            }
        }
    });
}

// Language switcher
async function switchLanguage(lang) {
    if (!translations[lang]) {
        await loadTranslations(lang);
    }
    currentLanguage = lang;
    applyTranslations(lang);
    document.documentElement.lang = lang;
}

// DOM Element References
const recommendationForm = document.getElementById("recommendation-form");
const recommendationsOutput = document.getElementById("recommendations-output");
const submitButton = document.getElementById("submit-button");
const languageSelector = document.getElementById("language-selector");

// Backend API URL
const BACKEND_API_URL = "/recommend";

// Initialize language support
document.addEventListener('DOMContentLoaded', async () => {
    // Load default language
    await loadTranslations('en');
    await loadTranslations('hi');
    
    // Apply initial English translations
    applyTranslations('en');
    
    // Language selector event
    languageSelector.addEventListener('change', (e) => {
        switchLanguage(e.target.value);
    });
});

// Form submission handler
recommendationForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    // Show loading state with animation
    recommendationsOutput.innerHTML = `
        <div class="text-center bg-white rounded-3xl shadow-xl p-12">
            <div class="inline-block animate-spin rounded-full h-16 w-16 border-4 border-indigo-200 border-t-indigo-600 mb-6"></div>
            <p class="text-indigo-600 text-xl font-semibold" data-i18n="fetching">
                Fetching personalized internships...
            </p>
        </div>
    `;
    
    // Apply current language to loading message
    applyTranslations(currentLanguage);
    
    submitButton.disabled = true;
    submitButton.classList.add("opacity-70", "cursor-not-allowed");

    try {
        // Collect form data
        const education_level = document.getElementById("education_level").value;
        const digital_literacy_level = document.getElementById("digital_literacy_level").value;
        
        // Get selected values from multi-select dropdowns
        const skillsSelect = document.getElementById("skills");
        const selectedSkills = Array.from(skillsSelect.selectedOptions).map(option => option.value);
        const skills = selectedSkills.join(",");
        
        const sectorSelect = document.getElementById("sector_interests");
        const selectedSectors = Array.from(sectorSelect.selectedOptions).map(option => option.value);
        const sector_interests = selectedSectors.join(",");
        
        const location_preference = document.getElementById("location_preference").value;

        // Get radio button value
        const firstGenYes = document.getElementById("first_generation_learner_yes");
        const first_generation_learner = firstGenYes.checked;

        // Prepare payload
        const payload = {
            education_level,
            skills,
            sector_interests,
            location_preference,
            digital_literacy_level,
            first_generation_learner,
        };

        // Send request
        const response = await fetch(BACKEND_API_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(payload),
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(
                errorData.message || `HTTP error! status: ${response.status}`,
            );
        }

        const recommendations = await response.json();

        // Display results
        recommendationsOutput.innerHTML = "";

        if (recommendations.length === 0) {
            recommendationsOutput.innerHTML = `
                <div class="text-center bg-white rounded-3xl shadow-xl p-12">
                    <i class="fas fa-search text-6xl text-gray-400 mb-6"></i>
                    <p class="text-gray-600 text-xl" data-i18n="noMatches">
                        No matching internships found. Try adjusting your preferences!
                    </p>
                </div>
            `;
        } else {
            // Create results header
            const resultsHeader = document.createElement("div");
            resultsHeader.className = "text-center mb-8";
            resultsHeader.innerHTML = `
                <h2 class="text-3xl font-bold text-gray-800 mb-4">
                    <i class="fas fa-star text-yellow-500 mr-3"></i>
                    Your Personalized Recommendations
                </h2>
                <p class="text-gray-600 text-lg">
                    Found ${recommendations.length} perfect matches for you!
                </p>
            `;
            recommendationsOutput.appendChild(resultsHeader);

            // Create cards container
            const cardsContainer = document.createElement("div");
            cardsContainer.className = "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6";

            recommendations.forEach((internship, index) => {
                const card = document.createElement("div");
                card.className = "card-hover bg-white rounded-2xl shadow-lg border-2 border-gray-100 p-6 relative overflow-hidden";
                
                // Score indicator
                const scoreColor = internship.score >= 35 ? 'bg-green-500' : 
                                 internship.score >= 25 ? 'bg-yellow-500' : 'bg-blue-500';
                
                card.innerHTML = `
                    <div class="absolute top-4 right-4 ${scoreColor} text-white text-xs font-bold px-3 py-1 rounded-full">
                        <span data-i18n="matchScore">Match Score</span>: ${Math.round(internship.score)}
                    </div>
                    
                    <div class="mb-4">
                        <h3 class="text-xl font-bold text-gray-800 mb-2 pr-16">
                            ${internship.title}
                        </h3>
                        <p class="text-indigo-600 font-semibold text-sm mb-3">
                            <i class="fas fa-building mr-2"></i>${internship.company}
                        </p>
                        <p class="text-gray-700 mb-4 leading-relaxed">
                            ${internship.short_description}
                        </p>
                    </div>
                    
                    <div class="space-y-2 text-sm text-gray-600 mb-6">
                        <div class="flex items-center">
                            <i class="fas fa-map-marker-alt w-4 text-red-500 mr-3"></i>
                            <span>${internship.location}</span>
                        </div>
                        <div class="flex items-center">
                            <i class="fas fa-money-bill-wave w-4 text-green-600 mr-3"></i>
                            <span class="font-semibold">${internship.stipend}</span>
                        </div>
                        <div class="flex items-center">
                            <i class="fas fa-clock w-4 text-blue-500 mr-3"></i>
                            <span>${internship.duration || "Flexible"}</span>
                        </div>
                        <div class="flex items-center">
                            <i class="fas fa-graduation-cap w-4 text-purple-500 mr-3"></i>
                            <span><span data-i18n="minEducation">Min. Education</span>: ${internship.education_level_min}</span>
                        </div>
                    </div>
                    
                    <a href="${internship.apply_link}" target="_blank" rel="noopener noreferrer" 
                       class="block w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-bold py-3 px-6 rounded-xl text-center transition-all duration-300 transform hover:scale-105">
                        <i class="fas fa-external-link-alt mr-2"></i>
                        <span data-i18n="applyNow">Apply Now</span>
                    </a>
                `;
                cardsContainer.appendChild(card);
            });
            
            recommendationsOutput.appendChild(cardsContainer);
        }
        
        // Apply translations to new content
        applyTranslations(currentLanguage);
        
    } catch (error) {
        console.error("Error fetching recommendations:", error);
        recommendationsOutput.innerHTML = `
            <div class="text-center bg-white rounded-3xl shadow-xl p-12">
                <i class="fas fa-exclamation-triangle text-6xl text-red-500 mb-6"></i>
                <p class="text-red-600 text-xl font-semibold mb-4" data-i18n="errorOccurred">
                    Oops! Something went wrong. Please try again later.
                </p>
                <p class="text-gray-500 text-sm">
                    Error: ${error.message}
                </p>
            </div>
        `;
        applyTranslations(currentLanguage);
    } finally {
        // Re-enable submit button
        submitButton.disabled = false;
        submitButton.classList.remove("opacity-70", "cursor-not-allowed");
    }
});