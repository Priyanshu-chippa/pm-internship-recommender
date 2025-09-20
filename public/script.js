// public/script.js

// 1. DOM Element References
const recommendationForm = document.getElementById("recommendation-form");
const recommendationsOutput = document.getElementById("recommendations-output");
const submitButton = document.getElementById("submit-button");

// 2. Backend API URL Constant
// Using relative URL since frontend and backend are served from same domain
const BACKEND_API_URL = "/recommend";

// 3. Form Submission Event Listener
recommendationForm.addEventListener("submit", async (event) => {
    event.preventDefault(); // Stop the default form submission

    // 4. Inside the Form Submission Handler

    // Show Loading State
    recommendationsOutput.innerHTML = `
        <p class="text-center text-indigo-600 dark:text-indigo-400 text-lg mt-8">
            <i class="fas fa-spinner fa-spin mr-2"></i>Fetching personalized internships...
        </p>
    `;
    submitButton.disabled = true; // Disable button to prevent multiple submissions
    submitButton.classList.add("opacity-50", "cursor-not-allowed"); // Visual cue for disabled

    try {
        // Collect Form Data
        const education_level =
            document.getElementById("education_level").value;
        const digital_literacy_level = document.getElementById(
            "digital_literacy_level",
        ).value;
        
        // Get selected values from multi-select dropdowns
        const skillsSelect = document.getElementById("skills");
        const selectedSkills = Array.from(skillsSelect.selectedOptions).map(option => option.value);
        const skills = selectedSkills.join(",");
        
        const sectorSelect = document.getElementById("sector_interests");
        const selectedSectors = Array.from(sectorSelect.selectedOptions).map(option => option.value);
        const sector_interests = selectedSectors.join(",");
        
        const location_preference = document.getElementById(
            "location_preference",
        ).value;

        // Get value from radio buttons for first_generation_learner
        const firstGenYes = document.getElementById(
            "first_generation_learner_yes",
        );
        const firstGenNo = document.getElementById(
            "first_generation_learner_no",
        );
        const first_generation_learner = firstGenYes.checked ? true : false;

        // Construct JSON Payload
        const payload = {
            education_level,
            skills,
            sector_interests,
            location_preference,
            digital_literacy_level,
            first_generation_learner,
        };

        // 5. Send POST Request to Backend
        const response = await fetch(BACKEND_API_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(payload),
        });

        // Handle non-OK HTTP responses
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(
                errorData.message || `HTTP error! status: ${response.status}`,
            );
        }

        const recommendations = await response.json();

        // 6. Handle Response - Display Recommendations
        recommendationsOutput.innerHTML = ""; // Clear loading message

        if (recommendations.length === 0) {
            recommendationsOutput.innerHTML = `
                <p class="text-center text-gray-700 dark:text-gray-300 text-lg mt-8">
                    No matching internships found. Try adjusting your preferences!
                </p>
            `;
        } else {
            const cardsContainer = document.createElement("div");
            cardsContainer.className =
                "grid grid-cols-1 md:grid-cols-2 gap-6 mt-8"; // Tailwind grid for cards

            recommendations.forEach((internship) => {
                const card = document.createElement("div");
                card.className =
                    "bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md border border-gray-200 dark:border-gray-700 hover:shadow-xl transition-shadow duration-300";

                card.innerHTML = `
                    <h3 class="text-xl font-semibold text-indigo-600 dark:text-indigo-400 mb-2">${internship.title}</h3>
                    <p class="text-gray-700 dark:text-gray-300 text-sm mb-1">${internship.company}</p>
                    <p class="text-gray-800 dark:text-gray-200 mb-3">${internship.short_description}</p>
                    <div class="space-y-1 text-gray-600 dark:text-gray-400 text-sm">
                        <p><i class="fas fa-map-marker-alt mr-2 text-gray-500"></i>${internship.location}</p>
                        <p><i class="fas fa-money-bill-wave mr-2 text-green-600"></i>${internship.stipend}</p>
                        <p><i class="fas fa-clock mr-2 text-blue-500"></i>${internship.duration || "Flexible"}</p>
                        <p><i class="fas fa-graduation-cap mr-2 text-purple-500"></i>Min. Education: ${internship.education_level_min}</p>
                    </div>
                    <a href="${internship.apply_link}" target="_blank" rel="noopener noreferrer" 
                       class="inline-block bg-indigo-500 hover:bg-indigo-600 text-white font-bold py-2 px-4 rounded-md mt-4 transition duration-300 ease-in-out">
                       Apply Now
                    </a>
                `;
                cardsContainer.appendChild(card);
            });
            recommendationsOutput.appendChild(cardsContainer);
        }
    } catch (error) {
        // Handle Errors
        console.error("Error fetching recommendations:", error);
        recommendationsOutput.innerHTML = `
            <p class="text-center text-red-600 dark:text-red-400 text-lg mt-8">
                <i class="fas fa-exclamation-triangle mr-2"></i>Oops! Something went wrong: ${error.message}. Please try again later.
            </p>
        `;
    } finally {
        // Finally block: Re-enable the submit button
        submitButton.disabled = false;
        submitButton.classList.remove("opacity-50", "cursor-not-allowed");
    }
});
