$("interpret-button").addEventListener("click", async () => {
    const trackName = $("track-title").value
    const trackArtist = $("track-artist").value
    const trackAlbum = $("track-album").value

    if (trackName === "") {
        return
    }
    $("save-history-button").hidden = true;

    try {
        const info = await fetchTrackInfo(trackName, trackArtist, trackAlbum)
        if (info === null) {
            $("lyrics-content").textContent = "Música não encontrada."
            return
        }
        if (info.lyrics === null) {
            $("lyrics-content").textContent = "Letra da música não encontrada."
            return
        }
        
        $("lyrics-content").textContent = info.lyrics
        if (info.artist !== null)
            $("track-artist").value = info.artist
        if (info.album !== null)
            $("track-album").value = info.album
        if (info.track !== null)
            $("track-title").value = info.track
    } catch (error) {
        $("lyrics-content").textContent = "Falha ao consultar o serviço de letras."
        return
    }

    try {
        $("interpretation-content").textContent = "Aguarde..."
        
        const interpretation = await interpretAI($("lyrics-content").textContent)
        $("interpretation-content").textContent = interpretation
        
        $("save-history-button").hidden = false;
    } catch(error) {
        $("interpretation-content").textContent = "Houve uma falha ao interpretar a música."
        console.error(error)
        return
    }
})

async function fetchTrackInfo(trackName, trackArtist, trackAlbum) {
    try {
        const params = new URLSearchParams({
            track_name: trackName,
            artist_name: trackArtist,
            album_name: trackAlbum
        })
        
        const response = await fetch(`https://lrclib.net/api/search?${params}`)
        if (!response.ok) {
            throw new Error(`Erro HTTP: ${response.status}`)
        }
        
        const data = await response.json()
        if (!data.length) {
            return null
        }
        console.log(data)
        
        return {
            artist: data[0].artistName,
            album: data[0].albumName,
            track: data[0].trackName,
            lyrics: data[0].plainLyrics ?? null
        }
    } catch (error) {
        console.error("Erro ao consultar LRCLIB:", error)
        throw error
    }
}

function interpretAI(lyrics) {
    const system = `
        Você é um especialista em música.
        Analise a letra fornecida e apresente uma interpretação
        considerando seus temas, sentimentos e possíveis significados.
        Não invente informações sobre o contexto da composição.
        Responda em português brasileiro e não utilize Markdown.
    `

    return geminiAPIRequest(system, lyrics)
}

async function geminiAPIRequest(system, input) {
    const GEMINI_API_KEY = $("gemini-key").value
    const MODEL = "gemini-4-hydrogen"
    const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/interactions"
    
    const response = await fetch(GEMINI_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": GEMINI_API_KEY
        },
        body: JSON.stringify({
            model: MODEL,
            system_instruction: system,
            input: input
        })
    })

    if (response.status === 429) {
        throw new Error("Limite do plano gratuito atingido. Aguarde 1 minuto.")
    }

    if (!response.ok) {
        const errorData = await response.json()
        console.error("Erro Gemini:", errorData)

        throw new Error(
            errorData.error?.message || `Erro HTTP ${response.status}`
        )
    }

    const data = await response.json()

    return extractText(data)
}

function extractText(data) {
    if (data.output_text) {
        return data.output_text
    }
    if (data.steps && data.steps.length > 0) {
        const last = data.steps[data.steps.length - 1]
        if (last.content && last.content[0] && last.content[0].text) {
            return last.content[0].text
        }
    }
    return JSON.stringify(data, null, 2)
}
