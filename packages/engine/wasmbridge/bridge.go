package wasmbridge

import (
	"bytes"
	"crypto/sha256"
	"encoding/json"
	"strings"

	"github.com/SynthReaper/Kenri/packages/engine"
)

type wasmOptions struct {
	IncludeHints bool              `json:"include_hints"`
	Provenances  map[string]string `json:"provenances"`
}

// MarshalError formats a JSON {"error": msg} payload for WASM boundaries.
func MarshalError(msg string) string {
	out, err := json.Marshal(map[string]string{"error": msg})
	if err != nil {
		return `{"error":"serialization failed"}`
	}
	return string(out)
}

func parseOptionsJSON(raw string) (engine.Options, error) {
	if raw == "" {
		return engine.Options{}, nil
	}
	var opts wasmOptions
	if err := json.Unmarshal([]byte(raw), &opts); err != nil {
		return engine.Options{}, err
	}
	return engine.Options{
		IncludeHints: opts.IncludeHints,
		Provenances:  opts.Provenances,
	}, nil
}

// EvalJSON evaluates a serialized Rulepack against serialized Inputs at asOf.
// Repeated calls with identical rulepack JSON reuse the cached compilation
// (see cache.go) and skip JSON decoding and expression re-parsing.
func EvalJSON(rulepackJSON, inputsJSON, asOf, optionsJSON string) string {
	key, compiled, hit := sharedCompiledCache.lookup([]byte(rulepackJSON))
	var rp engine.Rulepack
	if !hit {
		if err := json.Unmarshal([]byte(rulepackJSON), &rp); err != nil {
			return MarshalError("invalid rulepack json")
		}
	}
	var in engine.Inputs
	if err := json.Unmarshal([]byte(inputsJSON), &in); err != nil {
		return MarshalError("invalid inputs json")
	}
	opts, err := parseOptionsJSON(optionsJSON)
	if err != nil {
		return MarshalError("invalid options json")
	}
	if !hit {
		compiled, err = sharedCompiledCache.store(key, &rp)
		if err != nil {
			return MarshalError(err.Error())
		}
	}
	dec, err := compiled.Evaluate(in, asOf, opts)
	if err != nil {
		return MarshalError(err.Error())
	}
	out, err := json.Marshal(dec)
	if err != nil {
		return MarshalError("failed to serialize decision")
	}
	return string(out)
}

// pendingRulepack is one ScreenJSON entry: already compiled on a cache hit,
// or decoded but not yet compiled so packs outside the requested
// jurisdiction are never compiled, matching the previous behaviour.
type pendingRulepack struct {
	key      [sha256.Size]byte
	compiled *engine.CompiledRulepack
	rp       *engine.Rulepack
}

func (p *pendingRulepack) rulepack() *engine.Rulepack {
	if p.compiled != nil {
		return p.compiled.Rulepack()
	}
	return p.rp
}

func parseRulepacks(rulepacksJSON string) ([]pendingRulepack, string) {
	var raws []json.RawMessage
	if err := json.Unmarshal([]byte(rulepacksJSON), &raws); err != nil {
		return nil, MarshalError("invalid rulepacks json")
	}
	pending := make([]pendingRulepack, 0, len(raws))
	for _, raw := range raws {
		if bytes.Equal(bytes.TrimSpace(raw), []byte("null")) {
			return nil, MarshalError("rulepack entry must not be null")
		}
		key, compiled, hit := sharedCompiledCache.lookup(raw)
		if hit {
			pending = append(pending, pendingRulepack{key: key, compiled: compiled})
			continue
		}
		var rp engine.Rulepack
		if err := json.Unmarshal(raw, &rp); err != nil {
			return nil, MarshalError("invalid rulepacks json")
		}
		pending = append(pending, pendingRulepack{key: key, rp: &rp})
	}
	return pending, ""
}

// ScreenJSON screens serialized Rulepacks against serialized Inputs.
func ScreenJSON(rulepacksJSON, jurisdiction, inputsJSON, asOf, optionsJSON string, explicitOnly bool) string {
	pending, errJSON := parseRulepacks(rulepacksJSON)
	if errJSON != "" {
		return errJSON
	}
	var in engine.Inputs
	if err := json.Unmarshal([]byte(inputsJSON), &in); err != nil {
		return MarshalError("invalid inputs json")
	}
	opts, err := parseOptionsJSON(optionsJSON)
	if err != nil {
		return MarshalError("invalid options json")
	}
	want := strings.ToUpper(strings.TrimSpace(jurisdiction))
	matching := make([]*engine.CompiledRulepack, 0, len(pending))
	for i := range pending {
		p := &pending[i]
		if want != "" && strings.ToUpper(strings.TrimSpace(p.rulepack().Jurisdiction)) != want {
			continue
		}
		if p.compiled == nil {
			p.compiled, err = sharedCompiledCache.store(p.key, p.rp)
			if err != nil {
				return MarshalError(err.Error())
			}
		}
		matching = append(matching, p.compiled)
	}
	var decisions []engine.Decision
	if explicitOnly {
		decisions, err = engine.ScreenExplicitCompiledList(matching, jurisdiction, in, asOf, opts)
	} else {
		decisions, err = engine.BuildSchemeIndexCompiled(matching).Screen(jurisdiction, in, asOf, opts)
	}
	if err != nil {
		return MarshalError(err.Error())
	}
	out, err := json.Marshal(decisions)
	if err != nil {
		return MarshalError("failed to serialize screen decisions")
	}
	return string(out)
}

// SimulateJSON runs engine.Simulate over serialized Rulepack and Inputs JSON.
func SimulateJSON(rulepackJSON, inputsJSON, from, to, step string) string {
	key, compiled, hit := sharedCompiledCache.lookup([]byte(rulepackJSON))
	var rp engine.Rulepack
	if !hit {
		if err := json.Unmarshal([]byte(rulepackJSON), &rp); err != nil {
			return MarshalError("invalid rulepack json")
		}
	}
	var in engine.Inputs
	if err := json.Unmarshal([]byte(inputsJSON), &in); err != nil {
		return MarshalError("invalid inputs json")
	}
	if !hit {
		var err error
		compiled, err = sharedCompiledCache.store(key, &rp)
		if err != nil {
			return MarshalError(err.Error())
		}
	}
	sim, err := compiled.Simulate(in, from, to, step)
	if err != nil {
		return MarshalError(err.Error())
	}
	out, err := json.Marshal(sim)
	if err != nil {
		return MarshalError("failed to serialize simulation")
	}
	return string(out)
}
