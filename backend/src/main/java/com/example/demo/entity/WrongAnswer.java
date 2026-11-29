package com.example.demo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(
    name = "wrong_answer",
    uniqueConstraints = {
        @UniqueConstraint(name = "uk_mode_simplified", columnNames = {"quiz_mode", "simplified"})
    }
)
@Getter
@Setter
@NoArgsConstructor
public class WrongAnswer {
	@Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "quiz_mode", nullable = false, length = 30)
    private String quizMode; // "SIMP_TO_MEAN" 또는 "MEAN_TO_SIMP"

    @Column(nullable = false)
    private String simplified;

    private String pinyin;

    @Column(columnDefinition = "TEXT")
    private String meaning;

    @Column(nullable = false)
    private int stars = 0; // 정답 맞힐 때마다 1 증가 (5개 달성 시 DB에서 자동 삭제)
}