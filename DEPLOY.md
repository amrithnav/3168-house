# របៀប Upload / Deploy 3168 House ទៅ Cloud (Render ឬ Railway)

គម្រោងនេះត្រូវបានរៀបចំរួចរាល់ 100% ជាមួយ `Dockerfile`, `render.yaml`, និង `railway.json` ហើយ Support គ្រប់ឧបករណ៍ (**ទូរស័ព្ទដៃ, Tablet/iPad, និងកុំព្យូទ័រ**)។

---

## ជំហានទី ១៖ បញ្ជូនកូដទៅ GitHub

1. បង្កើត Repository ថ្មីមួយនៅលើ https://github.com/new (ឧទាហរណ៍ឈ្មោះ `3168-house`)។
2. បើក Terminal ក្នុងថត `d:\Website\3168-house` ហើយរត់ពាក្យបញ្ជាទាំង ៣ នេះ (ជំនួស `<YOUR_USERNAME>` ដោយឈ្មោះ GitHub របស់អ្នក)៖

```bash
git remote add origin https://github.com/<YOUR_USERNAME>/3168-house.git
git branch -M main
git push -u origin main
```

---

## ជំហានទី ២៖ Deploy ឡើង Render (ឥតគិតថ្លៃ & ងាយស្រួលបំផុត)

1. ចូលទៅ https://render.com ហើយ Sign in ជាមួយគណនី GitHub របស់អ្នក។
2. ចុច **New +** → **Blueprint** (ឬ **Web Service**) → ជ្រើសរើស Repository `3168-house`។
3. Render នឹងអានឯកសារ `render.yaml` និង `Dockerfile` ដោយស្វ័យប្រវត្តិ → ចុច **Apply / Deploy**។
4. រង់ចាំប្រហែល ២–៣ នាទី អ្នកនឹងទទួលបាន Link ផ្ទាល់ខ្លួនដូចជា `https://3168-house-pos.onrender.com` ដែលអាចបើកបានពីគ្រប់ទូរស័ព្ទ iPad និងកុំព្យូទ័រ!

> **ចំណាំអំពីការរក្សាទិន្នន័យ (Persistent Storage):**
> នៅលើ Render Free plan ទិន្នន័យថ្មីដែលបន្ថែមក្រោយ Deploy អាច Reset ពេល Server restart។ បើប្រើប្រាស់អាជីវកម្មប្រចាំថ្ងៃ សូមប្រើ **Render Starter ($7/ខែ) + Persistent Disk** ភ្ជាប់ទៅ `/var/data` ហើយកំណត់ Environment Variables៖
> - `DATA_DIR=/var/data/db`
> - `UPLOADS_DIR=/var/data/uploads`
>
> ឬប្រើ **Railway** (https://railway.app) → New Project → Deploy from GitHub Repo → ជ្រើស `3168-house` ហើយបន្ថែម Volume mount ទៅ `/var/data` ដូចគ្នា។

---

## ជំហានទី ៣៖ ដំឡើងជា App លើទូរស័ព្ទ / iPad (PWA)

- **iPhone / iPad (Safari):** បើក Link Website → ចុចប៊ូតុង **Share** → **Add to Home Screen**។
- **Android (Chrome):** បើក Link Website → ចុចម៉ឺនុយ **⋮** → **Add to Home screen / Install App**។
