const sessionHistory = {
    history: [],
    nextId: 1,

    add(record) {
        const entry = {
            id: this.nextId++,
            ...record
        }

        this.history.push(entry)
        return entry
    },

    getAll() {
        return this.history
    }
}

$("save-history-button").addEventListener("click", () => {
    const currentInterpretation = $("interpretation-content").textContent
    
    if (!currentInterpretation)
        return

    const record = sessionHistory.add({
        track: $("track-title").value,
        artist: $("track-artist").value,
        album: $("track-album").value,
        interpretation: currentInterpretation,
        timestamp: Date.now()
    })

    addHistoryItem(record)

    $("save-history-button").hidden = true
})

function addHistoryItem(record) {
    const container = $("history-content")

    const button = document.createElement("button")
    button.className = "history-item"

    const title = document.createElement("strong")
    title.textContent = record.track

    const artist = document.createElement("span")
    artist.textContent = record.artist

    const album = document.createElement("small")
    album.textContent = record.album || "Álbum desconhecido"

    button.append(title, artist, album)

    button.addEventListener("click", () => {
        $("lyrics-content").textContent = ""
        $("track-title").value = record.track
        $("track-artist").value = record.artist
        $("track-album").value = record.album || ""

        $("interpretation-content").textContent =
            record.interpretation

        $("save-history-button").hidden = true
    })

    container.appendChild(button)
}