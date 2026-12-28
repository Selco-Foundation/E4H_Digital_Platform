package org.egov.translation;

import org.egov.tracer.config.TracerConfiguration;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Import;

@SpringBootApplication
@Import({TracerConfiguration.class})
public class TranslationServiceApplication {
    public static void main(String[] args) {
        SpringApplication.run(TranslationServiceApplication.class, args);
    }
}
