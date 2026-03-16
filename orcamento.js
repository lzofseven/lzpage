document.addEventListener('DOMContentLoaded', () => {
    const steps = document.querySelectorAll('.step');
    const nextBtn = document.getElementById('nextBtn');
    const prevBtn = document.getElementById('prevBtn');
    const progressFill = document.getElementById('progressFill');
    const stepCounter = document.getElementById('stepCounter');
    const form = document.getElementById('orcamentoForm');

    let currentStep = 1;
    const totalSteps = steps.length;

    function updateSteps() {
        steps.forEach((step, index) => {
            step.classList.toggle('active', index === currentStep - 1);
        });

        // GSAP Animation for smooth entry
        gsap.fromTo(`.step[data-step="${currentStep}"]`, 
            { opacity: 0, x: 50 }, 
            { opacity: 1, x: 0, duration: 0.5, ease: "power2.out" }
        );

        // Update Buttons
        prevBtn.style.display = currentStep === 1 ? 'none' : 'flex';
        nextBtn.innerText = currentStep === totalSteps ? 'Enviar para WhatsApp' : 'Continuar';

        // Update Progress
        const progress = (currentStep / totalSteps) * 100;
        progressFill.style.width = `${progress}%`;
        stepCounter.innerText = `Pergunta ${currentStep} de ${totalSteps}`;
    }

    function validateStep() {
        const activeStep = document.querySelector(`.step[data-step="${currentStep}"]`);
        const inputs = activeStep.querySelectorAll('input, textarea');
        let isValid = true;

        inputs.forEach(input => {
            if (input.required && !input.value.trim()) {
                isValid = false;
                input.style.borderColor = 'red';
            } else {
                input.style.borderColor = 'rgba(255, 255, 255, 0.1)';
            }
        });

        // Extra check for radio buttons (Step 9 and 10)
        const radios = activeStep.querySelectorAll('input[type="radio"]');
        if (radios.length > 0) {
            const isChecked = Array.from(radios).some(r => r.checked);
            if (!isChecked) isValid = false;
        }

        return isValid;
    }

    nextBtn.addEventListener('click', () => {
        if (!validateStep()) {
            alert('Por favor, preencha o campo antes de continuar.');
            return;
        }

        if (currentStep < totalSteps) {
            currentStep++;
            updateSteps();
        } else {
            sendToWhatsApp();
        }
    });

    prevBtn.addEventListener('click', () => {
        if (currentStep > 1) {
            currentStep--;
            updateSteps();
        }
    });

    function sendToGoogleSheets(data) {
        const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbw5iE77mYmxZT4PJMdwgY4jLuqOYK-txAjWY72-CiVeMvDmaFTI9fDGRZ5M162r2OwU4Q/exec"; 
        
        if (SCRIPT_URL.includes("URL_DO_SEU_WEBHOOK_AQUI")) return;

        // Envio em background (sem await) para não travar o WhatsApp
        fetch(SCRIPT_URL, {
            method: "POST",
            mode: "no-cors",
            headers: {
                // Em modo no-cors, só aceita certos tipos. 
                // O Apps Script recebe o body mesmo assim.
                "Content-Type": "text/plain" 
            },
            body: JSON.stringify(data)
        }).catch(err => console.error("Erro background sheets:", err));
    }

    function sendToWhatsApp() {
        const formData = new FormData(form);
        const data = Object.fromEntries(formData.entries());

        // Desabilita botão e mostra feedback
        nextBtn.disabled = true;
        nextBtn.innerText = "Enviando...";

        // Envia para o Google Sheets (background)
        sendToGoogleSheets(data);

        // Formata mensagem para WhatsApp
        let message = `*Novo Pedido de Orçamento - loohansb*%0A%0A`;
        message += `*Nome:* ${data.nome}%0A`;
        message += `*Email:* ${data.email}%0A`;
        message += `*Telefone:* ${data.telefone}%0A`;
        message += `*Instagram:* ${data.instagram || 'Não informado'}%0A`;
        message += `*Website:* ${data.site || 'Não informado'}%0A`;
        message += `*Empresa:* ${data.empresa || 'Não informada'}%0A`;
        message += `*Cargo:* ${data.cargo || 'Não informado'}%0A`;
        message += `*Problema:* ${data.problema || 'Não detalhado'}%0A`;
        message += `*Urgência:* ${data.urgencia} / 5%0A`;
        message += `*Tem Sócio:* ${data.socio}%0A%0A`;
        message += `_Enviado via Funil de Orçamento_`;

        const whatsappNumber = '5591981588512';
        const url = `https://wa.me/${whatsappNumber}?text=${message}`;

        // Abre WhatsApp IMEDIATAMENTE antes que o browser bloqueie
        window.open(url, '_blank');
        
        // Reseta botão após um tempo
        setTimeout(() => {
            nextBtn.disabled = false;
            nextBtn.innerText = 'Enviar para WhatsApp';
        }, 3000);
    }

    // Initialize
    updateSteps();
});
