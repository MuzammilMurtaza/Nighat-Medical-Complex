(() => {
    const $ = id => document.getElementById(id);
    const state = { appointments: [], reports: [], verified: false, filter: 'Upcoming', ur: false, sequence: 0 };
    const labels = {
        Upcoming: 'آنے والی', Confirmed: 'تصدیق شدہ', Completed: 'مکمل', Cancelled: 'منسوخ',
        'All Appointments': 'تمام اپائنٹمنٹس', 'Next Appointment': 'اگلی اپائنٹمنٹ', 'Uploaded Reports': 'اپ لوڈ شدہ رپورٹس',
        'Verify access to see your records.': 'ریکارڈ دیکھنے کے لیے اپنی اپائنٹمنٹ کی تصدیق کریں۔',
        'No appointments in this view.': 'اس فہرست میں کوئی اپائنٹمنٹ نہیں۔',
        'Book or verify an appointment to get started.': 'شروع کرنے کے لیے اپائنٹمنٹ بک کریں یا تصدیق کریں۔',
        'No upcoming appointments.': 'کوئی آنے والی اپائنٹمنٹ نہیں۔',
        'View details': 'تفصیلات', Confirm: 'تصدیق', Cancel: 'منسوخ کریں', Reschedule: 'وقت تبدیل کریں',
        'Download slip': 'پرچی ڈاؤن لوڈ کریں', 'Print slip': 'پرچی پرنٹ کریں',
        'Verify appointment access': 'اپائنٹمنٹ کی تصدیق', 'Appointment reference': 'اپائنٹمنٹ آئی ڈی',
        'Access key': 'رسائی کی کلید', Verify: 'تصدیق کریں', 'Lock records': 'ریکارڈ بند کریں',
        'No reports to display.': 'دکھانے کے لیے کوئی رپورٹ نہیں۔',
        'Clinic open': 'کلینک کھلا ہے', 'Clinic closed': 'کلینک بند ہے', 'Hours unavailable': 'اوقات دستیاب نہیں',
        'Appointment details': 'اپائنٹمنٹ کی تفصیلات', 'Appointment confirmed': 'اپائنٹمنٹ کی تصدیق ہو گئی',
        'Notifications': 'اطلاعات', 'Copy access key': 'رسائی کی کلید کاپی کریں', 'New date': 'نئی تاریخ',
        'Loading times…': 'اوقات لوڈ ہو رہے ہیں۔۔۔', 'Uploading…': 'اپ لوڈ ہو رہا ہے۔۔۔',
        'Report submitted.': 'رپورٹ جمع ہو گئی۔', Refresh: 'دوبارہ لوڈ کریں',
        'In-Person Appointment': 'کلینک میں ملاقات', 'Online Appointment': 'آن لائن ملاقات',
        pending: 'زیر التوا', confirmed: 'تصدیق شدہ', completed: 'مکمل', cancelled: 'منسوخ',
        rescheduled: 'وقت تبدیل ہو گیا', 'no-show': 'غیر حاضر',
        'Save this key securely to restore access later.': 'دوبارہ رسائی کے لیے یہ کلید محفوظ رکھیں۔',
        'Use the access key supplied when you booked. For older appointments or a lost key, contact clinic staff for identity verification and a replacement.':
            'بکنگ کے وقت فراہم کی گئی کلید استعمال کریں۔ پرانی اپائنٹمنٹ یا گم شدہ کلید کے لیے کلینک کے عملے سے رابطہ کریں۔'
    };
    const t = value => state.ur ? labels[value] || value : value;
    const make = (tag, value, className) => {
        const node = document.createElement(tag);
        if (value) node.textContent = value;
        if (className) node.className = className;
        return node;
    };
    const button = (label, action) => {
        const node = make('button', t(label), 'dash-button');
        node.type = 'button';
        node.onclick = action;
        return node;
    };
    const dateFormat = new Intl.DateTimeFormat('en-CA', { timeZone:'Asia/Karachi', dateStyle:'short' });
    const today = () => dateFormat.format(new Date());
    const dateTime = item => Date.parse(item.date + 'T' + item.time.replace(/^(\d+):(\d+) (AM|PM)$/, (_, hour, minute, period) =>
        String(Number(hour) % 12 + (period === 'PM' ? 12 : 0)).padStart(2, '0') + ':' + minute) + ':00+05:00');
    const active = item => ['pending','confirmed','rescheduled'].includes(item.status.toLowerCase()) && dateTime(item) > Date.now();
    const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
    async function request(path, { method = 'GET', body, appointment } = {}) {
        const headers = { 'X-NMC-Patient': '1' };
        if (appointment) headers['X-NMC-Appointment'] = appointment;
        if (body && !(body instanceof FormData)) {
            headers['Content-Type'] = 'application/json';
            body = JSON.stringify(body);
        }
        const response = await fetch('/api/patient-portal' + path, { headers, method, body, cache:'no-store', signal:AbortSignal.timeout(12000) });
        const result = await response.json();
        if (!response.ok || !result.success) throw Object.assign(new Error(result.message || 'Request failed. Please try again.'), { status: response.status });
        return result.data;
    }
    let viewStatus;
    async function refresh() {
        const sequence = ++state.sequence;
        try {
            const data = await request('/records');
            if (sequence !== state.sequence) return;
            if (!viewStatus && JSON.stringify(data) === JSON.stringify({
                verified:state.verified,appointments:state.appointments,reports:state.reports
            })) return;
            Object.assign(state, data);
            viewStatus = '';
        } catch {
            if (sequence !== state.sequence) return;
            Object.assign(state, { verified:false, appointments:[], reports:[] });
            viewStatus = 'Records could not be loaded. Use Refresh to try again.';
        }
        render();
    }
    function show(title, ...contents) {
        $('dialogTitle').textContent = t(title);
        $('dialogBody').replaceChildren(...contents);
        if (!$('patientDialog').open) $('patientDialog').showModal();
    }
    function field(label, name, type = 'text') {
        const wrapper = make('label', t(label));
        const input = make('input');
        input.required = true;
        input.name = name;
        input.type = type;
        wrapper.append(input);
        return [wrapper,input];
    }
    function verify() {
        const form = make('form');
        const [reference, referenceInput] = field('Appointment reference', 'appointmentId');
        const [key, keyInput] = field('Access key', 'accessKey', 'password');
        referenceInput.maxLength = 100;
        keyInput.maxLength = 64;
        keyInput.autocomplete = 'off';
        const submit = make('button', t('Verify'), 'dash-button');
        const status = make('p');
        status.setAttribute('role','status');
        form.append(reference,key,submit,status);
        form.onsubmit = async event => {
            event.preventDefault();
            submit.disabled = true;
            try {
                await request('/verify', { method:'POST', body:{ appointmentId:referenceInput.value, accessKey:keyInput.value.trim() } });
                $('patientDialog').close();
                await refresh();
            } catch (error) { status.textContent = error.message; }
            finally { submit.disabled = false; }
        };
        const contents = [make('p',t('Use the access key supplied when you booked. For older appointments or a lost key, contact clinic staff for identity verification and a replacement.')),form];
        if (state.verified) contents.push(button('Lock records', async () => {
            try {
                await request('/sign-out', { method:'POST' });
                $('patientDialog').close();
                await refresh();
            } catch (error) { status.textContent = error.message; }
        }));
        show('Verify appointment access', ...contents);
    }
    function detailText(item) {
        return [item.doctorName, item.patientName, 'Reference ' + item.appointmentId, 'Token ' + item.tokenNumber,
            item.date + ' · ' + item.time, t(item.appointmentType), t(item.status.toLowerCase()), item.clinic, item.city,
            item.createdAt ? 'Booked ' + new Date(item.createdAt).toLocaleString('en-PK',{timeZone:'Asia/Karachi'}) : ''].filter(Boolean);
    }
    function downloadSlip(item) {
        const blob = new Blob([detailText(item).join('\n')],{type:'text/plain'});
        const url = URL.createObjectURL(blob);
        const link = make('a');
        link.href = url;
        link.download = item.appointmentId + '.txt';
        link.click();
        setTimeout(() => URL.revokeObjectURL(url),1000);
    }
    function details(item, print = false) {
        show('Appointment details', ...detailText(item).map(value => make('p',value)),
            button('Download slip', () => downloadSlip(item)), button('Print slip', () => window.print()));
        if (print) window.print();
    }
    function modify(item, action) {
        const form = make('form'), status = make('p');
        status.setAttribute('role','status');
        const submit = make('button', t(action[0].toUpperCase()+action.slice(1)), 'dash-button');
        const body = { action };
        let collect = () => {};
        if (action === 'reschedule') {
            const [label,date] = field('New date','date','date');
            const times = make('select');
            times.setAttribute('aria-label','New time');
            times.required = true;
            date.min = today();
            form.append(label,times);
            submit.disabled = true;
            let selection = 0;
            date.onchange = async () => {
                const current = ++selection;
                submit.disabled = true;
                times.replaceChildren();
                status.textContent = t('Loading times…');
                try {
                    const query = new URLSearchParams({date:date.value,doctorId:item.doctorId || ''});
                    const response = await fetch('/api/appointments/slots?' + query, {signal:AbortSignal.timeout(10000)});
                    const result = await response.json();
                    if (current !== selection) return;
                    if (!response.ok || !result.success) throw new Error(result.message);
                    times.replaceChildren(...result.data.slots.map(time => new Option(time,time)));
                    submit.disabled = !times.length;
                    status.textContent = times.length ? '' : result.data.reason;
                } catch (error) { if (current === selection) status.textContent = error.message; }
            };
            collect = () => Object.assign(body,{date:date.value,time:times.value});
        }
        form.append(submit,status);
        form.onsubmit = async event => {
            event.preventDefault();
            submit.disabled = true;
            collect();
            try {
                await request('/bookings/' + encodeURIComponent(item.appointmentId),{method:'PATCH',body});
                $('patientDialog').close();
                window.dispatchEvent(new Event('nmc-slot-change'));
                await refresh();
            } catch (error) { status.textContent = error.message; }
            finally { submit.disabled = false; }
        };
        show(action[0].toUpperCase()+action.slice(1), make('p',item.appointmentId + ' · ' + item.date + ' · ' + item.time), form);
    }
    function render() {
        const upcoming = state.appointments.filter(active).sort((a,b) => dateTime(a)-dateTime(b));
        const counts = status => state.appointments.filter(item => item.status.toLowerCase() === status).length;
        const next = upcoming[0];
        $('nextWelcome').textContent = next ? next.doctorName + ' · ' + next.date + ' · ' + next.time :
            t(state.verified ? 'No upcoming appointments.' : 'Book or verify an appointment to get started.');
        const stats = { Upcoming:upcoming.length, Confirmed:counts('confirmed'), Completed:counts('completed'), Cancelled:counts('cancelled'),
            'Next Appointment':next?.date || '—', 'Uploaded Reports':state.reports.length };
        $('statistics').replaceChildren(...Object.entries(stats).map(([label,value]) => {
            const card = make('article',null,'dash-stat');
            card.append(make('span',t(label)),make('strong',String(state.verified ? value : '🔒')));
            return card;
        }));
        $('appointmentTabs').replaceChildren(...['Upcoming','Confirmed','Completed','Cancelled','All Appointments'].map(filter => {
            const tab = button(filter,() => {
                state.filter=filter;
                render();
                $('appointmentTabs').querySelector('[aria-pressed=true]').focus();
            });
            tab.setAttribute('aria-pressed',String(state.filter === filter));
            return tab;
        }));
        $('recordsStatus').replaceChildren();
        if (viewStatus) $('recordsStatus').append(viewStatus,' ',button('Refresh',refresh));
        else if (!state.verified) $('recordsStatus').textContent = t('Verify access to see your records.');
        const records = state.filter === 'Upcoming' ? upcoming : state.filter === 'All Appointments' ? state.appointments :
            state.appointments.filter(item => item.status.toLowerCase() === state.filter.toLowerCase());
        const cards = records.map(item => {
            const card = make('article',null,'dash-appointment');
            const actions = make('div',null,'dash-actions');
            actions.append(button('View details',() => details(item)));
            if (active(item)) {
                if (item.status.toLowerCase() === 'pending') actions.append(button('Confirm', () => modify(item,'confirm')));
                actions.append(button('Reschedule',() => modify(item,'reschedule')),button('Cancel',() => modify(item,'cancel')));
            }
            actions.append(button('Download slip',() => downloadSlip(item)),button('Print slip',() => details(item,true)));
            card.append(make('h3',item.doctorName || item.clinic),...detailText(item).slice(item.doctorName ? 1 : 0).map(line => make('p',line)),actions);
            return card;
        });
        $('appointmentCards').replaceChildren(...(cards.length || !state.verified ? cards : [make('p',t('No appointments in this view.'))]));
        const form = $('reportForm'), previous = form.elements.appointment.value;
        form.elements.appointment.replaceChildren(...state.appointments.map(item => new Option(item.appointmentId,item.appointmentId)));
        if (state.appointments.some(item => item.appointmentId === previous)) form.elements.appointment.value = previous;
        form.hidden = !state.verified;
        $('reportList').replaceChildren(...state.reports.map(report => {
            const row = make('p');
            const link = make('a',report.originalFileName);
            link.href = '/api/patient-portal/reports/' + encodeURIComponent(report.reportId);
            row.append(link,' · ' + report.status);
            return row;
        }));
        if (!state.reports.length) $('reportList').textContent = t(state.verified ? 'No reports to display.' : 'Verify access to see your records.');
    }
    $('reportForm').onsubmit = async event => {
        event.preventDefault();
        const form = event.currentTarget, submit = form.querySelector('button');
        submit.disabled = true;
        $('reportStatus').textContent = t('Uploading…');
        try {
            await request('/reports',{method:'POST',body:new FormData(form),appointment:form.elements.appointment.value});
            $('reportStatus').textContent = t('Report submitted.');
            form.elements.reportFile.value = '';
            await refresh();
        } catch (error) { $('reportStatus').textContent = error.message; }
        finally { submit.disabled = false; }
    };
    function navigate() {
        const hash = location.hash.slice(1) || 'home';
        const view = ['reports','doctors','services','contact'].includes(hash) ? hash : 'home';
        document.querySelectorAll('[data-view]').forEach(section => { section.hidden = section.dataset.view !== view; });
        document.querySelectorAll('#navigation a[href^="#"]').forEach(link => {
            const current = link.hash === '#' + hash;
            link.classList.toggle('active',current);
            if (current) link.setAttribute('aria-current','location'); else link.removeAttribute('aria-current');
        });
        if (['appointments','myAppointments'].includes(hash)) $(hash).scrollIntoView({block:'start'});
        else window.scrollTo(0,0);
    }
    function saveKey(appointmentId, key) {
        const [label,input] = field('Access key','recovery');
        input.value = key;
        input.readOnly = true;
        show('Appointment confirmed', make('p',appointmentId + ' · ' + t('Save this key securely to restore access later.')),
            label,button('Copy access key',async () => {
                try { await navigator.clipboard.writeText(key); }
                catch { input.select(); }
            }));
        refresh();
    }
    $('patientDialog').addEventListener('close',() => $('dialogBody').replaceChildren());
    document.querySelectorAll('[data-verify]').forEach(el => el.onclick = verify);
    $('notificationButton').onclick = () => show('Notifications',make('p',$('nextWelcome').textContent));
    function changeLanguage(urdu, updateAssistant = true) {
        state.ur = urdu;
        document.documentElement.lang = state.ur ? 'ur' : 'en';
        document.documentElement.dir = state.ur ? 'rtl' : 'ltr';
        document.querySelectorAll('[data-ur]').forEach(node => {
            node.dataset.en ||= node.textContent;
            node.textContent = state.ur ? node.dataset.ur : node.dataset.en;
        });
        document.querySelectorAll('[data-language]').forEach(node => { node.textContent = state.ur ? 'English' : 'اردو'; });
        if (updateAssistant && typeof selectLanguage === 'function') selectLanguage(state.ur ? 'urdu' : 'english');
        render();
        tick();
        checkHours();
    }
    document.querySelectorAll('[data-language]').forEach(el => el.onclick = () => changeLanguage(!state.ur));
    function tick() {
        $('pkTime').textContent = new Intl.DateTimeFormat(state.ur ? 'ur-PK' : 'en-PK', {
            timeZone:'Asia/Karachi',dateStyle:'medium',timeStyle:'short'
        }).format(new Date()) + ' PKT';
    }
    async function checkHours() {
        const element = $('clinicOpen');
        try {
            const data = await request('/clinic-status');
            element.dataset.open = String(data.open);
            element.textContent = t(!data.verified ? 'Hours unavailable' : data.open ? 'Clinic open' : 'Clinic closed');
        } catch {
            element.dataset.open = 'false';
            element.textContent = t('Hours unavailable');
        }
    }
    window.addEventListener('hashchange',navigate);
    document.addEventListener('visibilitychange',() => { if (!document.hidden) refresh(); });
    setInterval(() => { if (!document.hidden) refresh(); },12000);
    setInterval(() => { tick(); if (!document.hidden) checkHours(); },30000);
    window.nmcPortal = { request, saveKey, newKey, refresh };
    navigate();
    let savedUrdu = false;
    try { savedUrdu = localStorage.getItem('nmc_patient_language') === 'urdu'; } catch {}
    changeLanguage(savedUrdu,false);
    refresh();
})();
