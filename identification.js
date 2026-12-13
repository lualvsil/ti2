// Identify by audio
$("identify-audio-button").addEventListener("click", async () => {
    const audio = $("audio-file").files[0];
    
    if (!audio) {
        $("audio-status").textContent = "Selecione um arquivo de áudio.";
        return;
    }

    resetReview()
    
    await identifyAudio(audio);
});

async function identifyAudio(audio) {
    const host = $("acr-host")
        .value.trim()
        .replace(/^https?:\/\//, "")
        .replace(/\/.*$/, "");

    const key = $("acr-access-key").value.trim();
    const secret = $("acr-access-secret").value;

    if (!host || !key || !secret) {
        $("audio-status").textContent =
            "Preencha as credenciais da ACRCloud.";
        return;
    }

    if (audio.size > 5 * 1024 * 1024) {
        $("audio-status").textContent =
            "Arquivo maior que 5 MB. Escolha um trecho menor.";
        return;
    }

    const button = $("identify-audio-button");
    button.disabled = true;
    $("audio-status").textContent = "Enviando áudio para identificação...";

    try {
        const timestamp = Math.floor(Date.now() / 1000).toString();
        const signature = await signRequest(key, secret, timestamp);

        const form = new FormData();

        const filename = audio.name ||
            (audio.type.includes("mp4")
                ? "recording.m4a"
                : "recording.webm");

        form.append("sample", audio, filename);
        form.append("sample_bytes", String(audio.size));
        form.append("access_key", key);
        form.append("timestamp", timestamp);
        form.append("signature", signature);
        form.append("data_type", "audio");
        form.append("signature_version", "1");

        const response = await fetch(
            `https://${host}/v1/identify`,
            {
                method: "POST",
                body: form
            }
        );

        const raw = await response.text();

        let data;

        try {
            data = JSON.parse(raw);
        } catch {
            data = { raw_response: raw };
        }

        console.log("Resposta ACRCloud:", data);

        if (!response.ok) {
            throw new Error(
                `HTTP ${response.status}: ${data.status?.msg || raw}`
            );
        }

        if (
            data.status?.code !== 0 &&
            data.status?.msg !== "Success"
        ) {
            throw new Error(
                `${data.status?.msg || "Falha na identificação"} ` +
                `(código ${data.status?.code ?? "?"})`
            );
        }

        const music = data.metadata?.humming?.[0];

        if (!music) {
            $("audio-status").textContent =
                "Áudio reconhecido, mas nenhuma música foi retornada.";
            return;
        }

        $("track-title").value = music.title || "";

        $("track-artist").value =
            music.artists?.map(artist => artist.name).join(", ") || "";

        $("track-album").value =
            music.album?.name || "";

        $("audio-status").textContent =
            `Identificada: ${music.title || "Título desconhecido"} — ` +
            `${music.artists?.map(artist => artist.name).join(", ") || "Artista desconhecido"}`;

    } catch (error) {
        const isNetworkError = error instanceof TypeError;

        $("audio-status").textContent = isNetworkError
            ? "Falha de rede ou CORS ao consultar a ACRCloud."
            : error.message;

        console.error("Erro ACRCloud:", error);

    } finally {
        button.disabled = false;
    }
}

async function signRequest(accessKey, accessSecret, timestamp) {
    const text = [
        "POST",
        "/v1/identify",
        accessKey,
        "audio",
        "1",
        timestamp,
    ].join("\n");
    const enc = new TextEncoder();
    const cryptoKey = await crypto.subtle.importKey(
        "raw",
        enc.encode(accessSecret),
        { name: "HMAC", hash: "SHA-1" },
        false,
        ["sign"],
    );
    const signature = await crypto.subtle.sign(
        "HMAC",
        cryptoKey,
        enc.encode(text),
    );
    let binary = "";
    new Uint8Array(signature).forEach(
        (byte) => (binary += String.fromCharCode(byte)),
    );
    return btoa(binary);
}


// Identificacao por imagem
$("identify-image-button").addEventListener('click', async () => {
    const file = $("image-file").files[0]
    if (file === undefined)
        return

    resetReview()
    $("identify-image-button").disabled = true
    
    try {
        $("image-status").textContent = "Aguarde..."

        const base64Image = await imageToBase64(file)

        const requestText = await geminiAPIRequest(
            null,
            [{
                type: "text",
                text: `
                    Leia o trecho manuscrito nesta imagem.
                    Identifique a música correspondente.
                    Retorne título, artista e álbum, se possível.
                    Não invente informações quando não houver
                    evidências suficientes.
                    Responda em JSON, com os campos textuais: artist, track, album.
                    A saída deve ser compatível com JSON.parse do JavaScript.
                `
            },
            {
                type: "image",
                data: base64Image,
                mime_type: file.type
            }]
        )
    
        console.log(requestText)
        const music = JSON.parse(requestText)

        if (!music.track) {
            $("image-status").textContent = "Música não reconhecida."
            return
        }
        
        $("track-title").value = music.track
        $("track-artist").value = music.artist || ""
        $("track-album").value = music.album || ""

        $("image-status").textContent = "Música reconhecida."
    } catch(error) {
        console.error("Erro ao identificar imagem:", error)
        $("image-status").textContent = "Houve um erro ao reconhecer a imagem."
        return
    } finally {
        $("identify-image-button").disabled = false
    }
});

function imageToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => {
            const base64 = reader.result.split(",")[1];
            resolve(base64);
        };

        reader.onerror = () => reject(reader.error);

        reader.readAsDataURL(file);
    });
}