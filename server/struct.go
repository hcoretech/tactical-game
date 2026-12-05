package server

import (
	"net/http"
	"sync"

	"github.com/fasthttp/websocket"
)

// Global Environmental Physics Constants
const (
	Gravity    = 0.55
	GroundY    = 730.0
	WorldWidth = 18000.0
)

// AccountProfile tracks the commercial metadata for Web3 authentication gating
type AccountProfile struct {
	Username     string `json:"username"`
	AvatarStyle  string `json:"avatarStyle"`  // Maps custom premium visual skin colors
	CryptoWallet string `json:"cryptoWallet"` // Stores verified MetaMask public wallet hash
	IsPremium    bool   `json:"isPremium"`    // Unlocks premium status tier flags
}

// PlayerState represents an active, synchronized user session in the game map
type PlayerState struct {
	ID         string         `json:"id"`
	X          float64        `json:"x"`
	Y          float64        `json:"y"`
	Vy         float64        `json:"vy"`
	Facing     int            `json:"facing"`
	IsFiring   bool           `json:"isFiring"`
	WeaponType string         `json:"weaponType"`
	Health     int            `json:"health"`
	MaxHealth  int            `json:"maxHealth"`
	Profile    AccountProfile `json:"profile"` // Injects Web3 identity mappings
}

// Alien represents the pathfinding AI drone tracking targets dynamically
type Alien struct {
	ID    string  `json:"id"`
	X     float64 `json:"x"`
	Y     float64 `json:"y"`
	Speed float64 `json:"speed"`
}

// PodState represents a destructible red glowing hive pod obstacle unit
type PodState struct {
	ID     string  `json:"id"`
	X      float64 `json:"x"`
	Y      float64 `json:"y"`
	Health int     `json:"health"`
	IsDead bool    `json:"isDead"`
}

// CrateState represents a falling parachute weapon supply box state signature
type CrateState struct {
	ID     string  `json:"id"`
	X      float64 `json:"x"`
	Y      float64 `json:"y"`
	IsDead bool    `json:"isDead"`
}

// BossState tracks the mathematical parameters for floating boss maneuvers
type BossState struct {
	X         float64 `json:"x"`
	Y         float64 `json:"y"`
	Health    int     `json:"health"`
	MaxHealth int     `json:"maxHealth"`
	IsDead    bool    `json:"isDead"`
	Angle     float64 `json:"angle"` // Drives the division-by-zero protected sine wave paths
	Type      string  `json:"type"`
}

// GamePayload encapsulates the global theater snapshot pushed downstream
type GamePayload struct {
	Players          map[string]*PlayerState `json:"players"`
	Aliens           map[string]*Alien       `json:"aliens"`
	Pods             map[string]*PodState    `json:"pods"`
	Crates           map[string]*CrateState  `json:"crates"`
	Boss             *BossState              `json:"boss"`
	CurrentLevel     int                     `json:"currentLevel"`
	MaxLevelUnlocked int                     `json:"maxLevelUnlocked"`
	StageCleared     bool                    `json:"stageCleared"`
}

// GameRoom handles synchronized resource groupings across memory locks
type GameRoom struct {
	clients          map[*websocket.Conn]string
	players          map[string]*PlayerState
	aliens           map[string]*Alien
	pods             map[string]*PodState
	crates           map[string]*CrateState
	boss             *BossState
	currentLevel     int
	maxLevelUnlocked int
	stageCleared     bool
	mutex            sync.Mutex
}

// GameRoomServer forces the public interface abstraction compliance
type GameRoomServer interface {
	HandleWS(w http.ResponseWriter, r *http.Request)
}

// NewGameRoom generates and initializes an absolute modular server lobby cell loop
func NewGameRoom() GameRoomServer {
	gr := &GameRoom{
		clients:          make(map[*websocket.Conn]string),
		players:          make(map[string]*PlayerState),
		aliens:           make(map[string]*Alien),
		pods:             make(map[string]*PodState),
		crates:           make(map[string]*CrateState),
		currentLevel:     1,
		maxLevelUnlocked: 1,
		stageCleared:     false,
	}
	gr.LoadProceduralLevel(1)
	go gr.StartGameLoop()
	go gr.SpawnAlienSwarm()
	go gr.DropSupplyCrates()
	return gr
}
