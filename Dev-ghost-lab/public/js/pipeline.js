// Animate pipeline steps sequentially then loop
const steps = document.querySelectorAll('.pipe-step');
let activeStep = 0;

function animatePipeline() {
  steps.forEach(s => s.classList.remove('active'));
  if (steps[activeStep]) steps[activeStep].classList.add('active');
  activeStep = (activeStep + 1) % steps.length;
}

setInterval(animatePipeline, 1200);