// server/simulation.go
package server

import (
	"encoding/json"
	"fmt"
	"math"
	"math/rand"
	"time"

	"github.com/fasthttp/websocket"
)

// LoadProceduralLevel scales tactical theater layout mechanics based on current stage index
func (gr *GameRoom) LoadProceduralLevel(level int) {
	gr.aliens = make(map[string]*Alien)
	gr.pods = make(map[string]*PodState)
	gr.crates = make(map[string]*CrateState)

	podCount := 5 + (level * 2)
	podHealth := 100 + (level * 20)
	bossHealth := 500 + (level * 150)

	for i := 0; i < podCount; i++ {
		podID := fmt.Sprintf("pod_lvl%d_%d", level, i)
		gr.pods[podID] = &PodState{ID: podID, X: float64(2000 + (i * 2400)), Y: 690, Health: podHealth, IsDead: false}
	}

	bossType := "Scout Vanguard"
	if level > 10 {
		bossType = "Cruiser Dreadnought"
	}
	if level > 20 {
		bossType = "Leviathan Prime Overlord"
	}

	gr.boss = &BossState{X: 17200, Y: 400, Health: bossHealth, MaxHealth: bossHealth, IsDead: false, Type: bossType}
}

// DropSupplyCrates manages falling reinforcement weapons boxes dropping continuously
func (gr *GameRoom) DropSupplyCrates() {
	r := rand.New(rand.NewSource(time.Now().UnixNano()))
	for {
		time.Sleep(6000 * time.Millisecond)
		gr.mutex.Lock()
		if len(gr.players) > 0 {
			crateID := fmt.Sprintf("crate_%d", r.Intn(9000)+1000)
			gr.crates[crateID] = &CrateState{ID: crateID, X: 500.0 + r.Float64()*16000.0, Y: 0, IsDead: false}
		}
		gr.mutex.Unlock()
	}
}

// SpawnAlienSwarm extracts crawling enemy drones out of living incubator nodes
func (gr *GameRoom) SpawnAlienSwarm() {
	r := rand.New(rand.NewSource(time.Now().UnixNano()))
	for {
		time.Sleep(time.Duration(1500-int(math.Min(1000, float64(gr.currentLevel*40)))) * time.Millisecond)
		gr.mutex.Lock()
		if len(gr.players) > 0 && len(gr.aliens) < (6+(gr.currentLevel*2)) {
			for _, pod := range gr.pods {
				if !pod.IsDead {
					alienID := fmt.Sprintf("alien_%d", r.Intn(90000)+10000)
					gr.aliens[alienID] = &Alien{ID: alienID, X: pod.X, Y: 730, Speed: 1.5 + float64(gr.currentLevel)*0.15 + r.Float64()*1.2}
				}
			}
		}
		gr.mutex.Unlock()
	}
}

// StartGameLoop iterates the general physics telemetry matrix states every 16ms
func (gr *GameRoom) StartGameLoop() {
	ticker := time.NewTicker(16 * time.Millisecond)
	defer ticker.Stop()
	for range ticker.C {
		gr.mutex.Lock()

		// AI Target Tracker Engine
		for _, alien := range gr.aliens {
			var closest *PlayerState
			minDist := math.MaxFloat64
			for _, p := range gr.players {
				if p.Health <= 0 {
					continue
				}
				dist := math.Abs(p.X - alien.X)
				if dist < minDist {
					minDist = dist
					closest = p
				}
			}
			if closest != nil {
				if alien.X < closest.X {
					alien.X += alien.Speed
				} else {
					alien.X -= alien.Speed
				}
			}
		}

		// Pull Parachute crates down toward the ground boundary
		for _, crate := range gr.crates {
			if !crate.IsDead && crate.Y < 715 {
				crate.Y += 3.5
			}
		}

		// Update floating wave parameters securely to eliminate division crashes
		if gr.boss != nil && !gr.boss.IsDead {
			gr.boss.Angle += 0.04 + (float64(gr.currentLevel) * 0.002)
			gr.boss.Y = 380 + math.Sin(gr.boss.Angle*1.6)*130
			gr.boss.X = 17200 + math.Cos(gr.boss.Angle*0.8)*500
		}

		// Gather full snapshot payload map configurations to stream downstream
		payload := GamePayload{
			Players:          gr.players,
			Aliens:           gr.aliens,
			Pods:             gr.pods,
			Crates:           gr.crates,
			Boss:             gr.boss,
			CurrentLevel:     gr.currentLevel,
			MaxLevelUnlocked: gr.maxLevelUnlocked,
			StageCleared:     gr.stageCleared,
		}

		bytes, _ := json.Marshal(payload)
		for client := range gr.clients {
			_ = client.WriteMessage(websocket.TextMessage, bytes)
		}
		gr.mutex.Unlock()
	}
}

// HandleAction captures programmatic interaction requests routed from web sockets
func (gr *GameRoom) HandleAction(playerID, action string, input map[string]interface{}) {
	switch action {
	case "kill_alien":
		alienID, _ := input["alienId"].(string)
		delete(gr.aliens, alienID)
	case "hit_pod":
		podID, _ := input["podId"].(string)
		if pod, exists := gr.pods[podID]; exists && !pod.IsDead {
			pod.Health -= 5
			if pod.Health <= 0 {
				pod.IsDead = true
			}
		}
	case "hit_boss":
		if gr.boss != nil && !gr.boss.IsDead {
			damageDivider := 1.0 + float64(gr.currentLevel)*0.1
			actualDamage := int(math.Max(1, 12.0/damageDivider))
			gr.boss.Health -= actualDamage
			if gr.boss.Health <= 0 {
				gr.boss.Health = 0
				gr.boss.IsDead = true
				gr.stageCleared = true
				if gr.currentLevel == gr.maxLevelUnlocked && gr.maxLevelUnlocked < 30 {
					gr.maxLevelUnlocked++
				}
			}
		}
	case "select_stage":
		if targetLvl, ok := input["level"].(float64); ok {
			lvlInt := int(targetLvl)
			if lvlInt <= gr.maxLevelUnlocked && lvlInt >= 1 && lvlInt <= 30 {
				gr.currentLevel = lvlInt
				gr.stageCleared = false
				gr.LoadProceduralLevel(gr.currentLevel)
				for _, p := range gr.players {
					p.X = 50
					p.Y = GroundY
					p.Health = 100
				}
			}
		}
	case "collect_crate":
		crateID, _ := input["crateId"].(string)
		if crate, exists := gr.crates[crateID]; exists && !crate.IsDead {
			crate.IsDead = true
			if p, exists := gr.players[playerID]; exists {
				p.WeaponType = "triple"
				go func(player *PlayerState, targetRoom *GameRoom) {
					time.Sleep(10 * time.Second)
					targetRoom.mutex.Lock()
					player.WeaponType = "normal"
					targetRoom.mutex.Unlock()
				}(p, gr)
			}
		}
	case "take_damage":
		if p, exists := gr.players[playerID]; exists && p.Health > 0 {
			p.Health -= 1
			if p.Health <= 0 {
				p.Health = 0
			}
		}
	case "take_fixed_pod_damage":
		if p, exists := gr.players[playerID]; exists && p.Health > 0 {
			p.Health -= 1
			if p.Health <= 0 {
				p.Health = 0
			}
		}
	case "next_level":
		if gr.stageCleared && gr.currentLevel < 30 {
			gr.currentLevel++
			if gr.currentLevel > gr.maxLevelUnlocked {
				gr.maxLevelUnlocked = gr.currentLevel
			}
			gr.stageCleared = false
			gr.LoadProceduralLevel(gr.currentLevel)
			for _, p := range gr.players {
				p.X = 50
				p.Y = GroundY
				p.Health = 100
			}
		}
	}
}
