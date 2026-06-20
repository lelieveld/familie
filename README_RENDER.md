# De Grote Lelieveld Tilburg Challenge op Render

Deze map is klaar om op Render te zetten als Node web service.

## Start lokaal

```bash
npm install
npm start
```

Open daarna `http://localhost:3000`.

## Render

1. Zet deze `outputs`-map in een GitHub-repository.
2. Maak in Render een nieuwe **Web Service**.
3. Kies deze repository.
4. Gebruik:
   - Build command: `npm install`
   - Start command: `npm start`
5. Zet bij Environment:
   - `ADMIN_PASSWORD`: `amade001`
   - `DATA_DIR`: `/data`
   - `CLOUDINARY_CLOUD_NAME`: je Cloudinary cloud name
   - Optie A: `CLOUDINARY_UPLOAD_PRESET`: jouw unsigned upload preset
   - Optie B: `CLOUDINARY_API_KEY` en `CLOUDINARY_API_SECRET`
6. Voeg een Render disk toe:
   - Mount path: `/data`
   - Size: 1 GB

Als Cloudinary niet is ingevuld, bewaart de app foto's op de Render disk. Met Cloudinary ingevuld gaan foto's naar de externe fotosite.

Gebruik bij voorkeur optie A met een unsigned upload preset. Als je liever met API key + API secret werkt, vul dan optie B in op Render. Zet de API secret nooit in publieke bestanden.
