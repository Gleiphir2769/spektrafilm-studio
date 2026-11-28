package main

import (
	"bytes"
	"strings"
)

// Each line is emitted by the engine after a milestone. Report only completed
// milestones; the renderer does not measure a fraction of wall-clock time.
type renderLog struct {
	buf      bytes.Buffer
	consumed int
	report   func(string)
}

func (l *renderLog) Write(p []byte) (int, error) {
	n, err := l.buf.Write(p)
	for {
		pending := l.buf.Bytes()[l.consumed:]
		end := bytes.IndexByte(pending, '\n')
		if end < 0 {
			break
		}
		line := string(pending[:end])
		l.consumed += end + 1
		for _, m := range milestones {
			if strings.HasPrefix(line, m.prefix) {
				l.report(m.stage)
				break
			}
		}
	}
	return n, err
}

var milestones = []struct{ prefix, stage string }{
	{"Profiles loaded:", "Reading photograph"},
	{"Image loaded:", "Initializing engine"},
	{"Backend:", "Rendering image"},
	{"stage filming_expose:", "Developing film"},
	{"stage filming_develop:", "Film developed"},
	{"stage printing:", "Scanning print"},
	{"Pipeline:", "Encoding output"},
	{"Saved:", "Sending image"},
}
