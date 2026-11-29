package com.example.demo.entity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "vocabulary")
@Getter @Setter
@NoArgsConstructor
public class Vocabulary {
	@Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 50)
    private String simplified; // 중국어 간체

    @Column(length = 100)
    private String pinyin;     // 병음 (선택 입력 가능)

    @Column(nullable = false)
    private String meaning;    // 한국어 뜻
}