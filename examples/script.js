
    let currentStep = 1;
    const totalSteps = 4;
    const formData = {};

    console.log("hello world")
    function updateProgressBar() {
    const progressFill = document.querySelector('.progress-line-fill');
    const progressSteps = document.querySelectorAll('.progress-step');

    // Update progress line
    const progressPercentage = ((currentStep - 1) / (totalSteps - 1)) * 100;
    progressFill.style.width = progressPercentage + '%';

    // Update step indicators
    progressSteps.forEach((step, index) => {
    const stepNumber = index + 1;
    step.classList.remove('active', 'completed');

    if (stepNumber < currentStep) {
    step.classList.add('completed');
    step.innerHTML = '✓';
} else if (stepNumber === currentStep) {
    step.classList.add('active');
    step.innerHTML = stepNumber;
} else {
    step.innerHTML = stepNumber;
}
});
}

    function showStep(step) {
    // Hide all steps
    document.querySelectorAll('.form-step').forEach(stepEl => {
        stepEl.classList.remove('active');
    });

    // Show current step
    document.getElementById(`step-${step}`).classList.add('active');

    updateProgressBar();
}

    function validateStep(step) {
    const currentStepEl = document.getElementById(`step-${step}`);
    const requiredFields = currentStepEl.querySelectorAll('[required]');
    let isValid = true;

    requiredFields.forEach(field => {
    const formGroup = field.closest('.form-group');
    formGroup.classList.remove('error');

    if (field.type === 'checkbox' && !field.checked) {
    formGroup.classList.add('error');
    isValid = false;
} else if (field.type !== 'checkbox' && !field.value.trim()) {
    formGroup.classList.add('error');
    isValid = false;
} else if (field.type === 'email' && !isValidEmail(field.value)) {
    formGroup.classList.add('error');
    isValid = false;
}
});

    return isValid;
}

    function isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

    function collectStepData(step) {
    const currentStepEl = document.getElementById(`step-${step}`);
    const inputs = currentStepEl.querySelectorAll('input, select, textarea');

    inputs.forEach(input => {
    if (input.type === 'checkbox' && input.name === 'skills') {
    if (!formData.skills) formData.skills = [];
    if (input.checked && !formData.skills.includes(input.value)) {
    formData.skills.push(input.value);
} else if (!input.checked) {
    const index = formData.skills.indexOf(input.value);
    if (index > -1) formData.skills.splice(index, 1);
}
} else if (input.type === 'checkbox') {
    formData[input.name] = input.checked;
} else {
    formData[input.name] = input.value;
}
});
}

    function nextStep() {
    if (validateStep(currentStep)) {
    collectStepData(currentStep);

    if (currentStep < totalSteps) {
    currentStep++;
    showStep(currentStep);
}
}
}

    function prevStep() {
    if (currentStep > 1) {
    currentStep--;
    showStep(currentStep);
}
}

    function submitForm() {
    if (validateStep(currentStep)) {
    collectStepData(currentStep);

    // Simulate form submission
    console.log('Form Data:', formData);

    // Show success message
    document.querySelector('.form-container').innerHTML = `
                    <div class="success-message">
                        <div class="success-icon">✓</div>
                        <h2>Registration Successful!</h2>
                        <p>Thank you for completing the registration. We'll be in touch soon.</p>
                        <div style="margin-top: 20px; padding: 15px; background: #f8f9fa; border-radius: 10px; text-align: left;">
                            <strong>Summary:</strong><br>
                            Name: ${formData.firstName} ${formData.lastName}<br>
                            Email: ${formData.email}<br>
                            Job: ${formData.jobTitle} at ${formData.company}<br>
                            Skills: ${formData.skills ? formData.skills.join(', ') : 'None selected'}
                        </div>
                        <button type="button" class="btn btn-next" onclick="location.reload()" style="margin-top: 20px;">Start Over</button>
                    </div>
                `;
}
}

    // Add smooth hover effects for form inputs
    document.addEventListener('DOMContentLoaded', function () {
    const inputs = document.querySelectorAll('input, select, textarea');

    inputs.forEach(input => {
    input.addEventListener('focus', function () {
    this.parentElement.style.transform = 'translateY(-2px)';
});

    input.addEventListener('blur', function () {
    this.parentElement.style.transform = 'translateY(0)';
});
});

    // Initialize progress bar
    updateProgressBar();
});

    // Add keyboard navigation
    document.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.target.matches('textarea')) {
    e.preventDefault();
    if (currentStep < totalSteps) {
    nextStep();
} else {
    submitForm();
}
}
});

    document.addEventListener('DOMContentLoaded', function () {
        console.log("sessionRecordingSDK loaded",SessionRecordingSDK);
        const recorder = new SessionRecordingSDK({
            assetEndpoint: 'http://localhost:8000/api/preserve-assets',
            userId: 'userid-12345',
            preserveAssets: true,
            assetBatchSize: 15,
            assetBatchDelay: 2000
        });


        // Recording starts automatically
        console.log('Session info:', recorder.getSessionInfo());
    })
