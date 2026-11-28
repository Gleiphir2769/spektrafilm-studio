package main

import (
	"reflect"
	"testing"
)

func TestRenderLogReportsOnlyCompleteEngineMilestones(t *testing.T) {
	var got []string
	log := renderLog{report: func(stage string) { got = append(got, stage) }}
	messages := []string{"Profiles loa", "ded: 12 ms\r\nImage loaded: 100x100\n", "stage filming_expose: 7", " ms\nstage grain.final_blur: 3 ms\nstage printing: 5 ms\n"}
	for _, chunk := range messages {
		_, _ = log.Write([]byte(chunk))
	}
	want := []string{"Reading photograph", "Initializing engine", "Developing film", "Scanning print"}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("got %v; want %v", got, want)
	}
	if log.consumed != log.buf.Len() {
		t.Fatal("unconsumed complete lines")
	}
}
