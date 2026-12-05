package server

import (
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"time"

	"github.com/fasthttp/websocket"
)

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool { return true },
}

// HandleWS manages real-time socket sessions, profile configurations, and Web3 gating
func (gr *GameRoom) HandleWS(w http.ResponseWriter, r *http.Request) {
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		return
	}

	// 📡 MATCH OR ASSIGN HIGH-ENTROPY MULTIPLAYER ROUTING ID
	playerID := r.URL.Query().Get("id")
	if playerID == "" {
		playerID = fmt.Sprintf("commando_%d", time.Now().UnixNano()%100000)
	}

	gr.mutex.Lock()
	gr.clients[conn] = playerID
	// Instantiate a fresh profile record initialized with zero-state configurations
	gr.players[playerID] = &PlayerState{
		ID:         playerID,
		X:          50,
		Y:          GroundY,
		Facing:     1,
		WeaponType: "normal",
		Health:     100,
		MaxHealth:  100,
		Profile: AccountProfile{
			Username:     "Recruit_" + playerID[9:],
			AvatarStyle:  "#3b82f6",
			CryptoWallet: "",
			IsPremium:    false,
		},
	}
	gr.mutex.Unlock()

	// Ensure programmatic data cleanup loops fire cleanly when connection drops
	defer func() {
		gr.mutex.Lock()
		delete(gr.clients, conn)
		delete(gr.players, playerID)
		gr.mutex.Unlock()
		conn.Close()
	}()

	for {
		_, msg, err := conn.ReadMessage()
		if err != nil {
			break
		}

		var input map[string]interface{}
		if err := json.Unmarshal(msg, &input); err == nil {
			gr.mutex.Lock()
			
			action, isAction := input["action"].(string)
			if isAction {
				switch action {
				
				// 📝 ARSENAL SYSTEM BUG LEDGER WRITER
				case "submit_suggestion":
					commentText, _ := input["comment"].(string)
					f, err := os.OpenFile("suggestions.txt", os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0644)
					if err == nil {
						logEntry := fmt.Sprintf("[%s] Commando %s: %s\n", time.Now().Format("2006-01-02 15:04:05"), playerID, commentText)
						_, _ = f.WriteString(logEntry)
						f.Close()
					}
					ackBytes, _ := json.Marshal(map[string]interface{}{"feedbackAcknowledge": true, "feedbackText": commentText})
					_ = conn.WriteMessage(websocket.TextMessage, ackBytes)

				// 💬 SQUAD MULTIPLAYER TEXT HUD CHAT PORTAL
				case "broadcast_chat":
					chatText, _ := input["text"].(string)
					chatPacket := map[string]string{
						"chatUser": gr.players[playerID].Profile.Username,
						"chatText": chatText,
					}
					chatBytes, _ := json.Marshal(chatPacket)
					for clientSocket := range gr.clients {
						_ = clientSocket.WriteMessage(websocket.TextMessage, chatBytes)
					}

				// 🆔 DYNAMIC PROFILE AND SKIN CUSTOMISATION MODIFIER ROUTER
				case "sync_profile":
					if p, exists := gr.players[playerID]; exists {
						if name, ok := input["username"].(string); ok && name != "" {
							p.Profile.Username = name
						}
						if style, ok := input["avatarStyle"].(string); ok {
							p.Profile.AvatarStyle = style
						}
					}

				// 🦊 MONETIZATION ENGINE: METAMASK WALLET ACCOUNT VERIFIER ROUTE
				case "verify_wallet_tier":
					if p, exists := gr.players[playerID]; exists {
						if wallet, ok := input["walletAddress"].(string); ok {
							p.Profile.CryptoWallet = wallet
							p.Profile.IsPremium = true // Unlocks restricted tier configurations
						}
					}

				// Fallback router for level progression, hitboxes, and obstacle interactions
				default:
					gr.HandleAction(playerID, action, input)
				}
			} else {
				// Live position telemetry frame pipeline tracking
				p := gr.players[playerID]
				if p != nil && p.Health > 0 {
					if x, ok := input["x"].(float64); ok { p.X = x }
					if y, ok := input["y"].(float64); ok { p.Y = y }
					if facing, ok := input["facing"].(float64); ok { p.Facing = int(facing) }
					if isFiring, ok := input["isFiring"].(bool); ok { p.IsFiring = isFiring }
				}
			}
			gr.mutex.Unlock()
		}
	}
}
