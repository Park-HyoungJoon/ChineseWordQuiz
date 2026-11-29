package com.example.demo.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.List;

import com.example.demo.entity.Vocabulary;

@Getter @Setter
@NoArgsConstructor
@AllArgsConstructor
public class BulkInsertResponse {
    private int insertedCount;          // 실제 저장된 단어 수
    private int skippedCount;           // 중복으로 제외된 단어 수
    private List<String> skippedWords;  // 제외된 중복 간체 목록
    private List<Vocabulary> savedList; // 저장된 단어 엔티티 목록
}