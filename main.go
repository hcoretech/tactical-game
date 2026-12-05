package main

import (
	"log"
	"net/http"

	"github.com/hcoretech/my-tactical-game/server"
)

func main() {
	room := server.NewGameRoom()

	http.HandleFunc("/ws/contra", room.HandleWS)
	http.Handle("/", http.FileServer(http.Dir("./static")))

	log.Println("🚀 GO ARCADE INFRASTRUCTURE LOOP RUNNING AT http://localhost:8080")
	log.Fatal(http.ListenAndServe(":8080", nil))
}
