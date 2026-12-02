package cl.smartvolt.backend.model;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "asistencias")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class Asistencia {
    @Id
    private String marcaId;
    private String workerId;
    private String siteId;
    private String tipo; // ENTRADA / SALIDA
    private Long timestamp;
    private Double latitud;
    private Double longitud;
    private String estado; // VALIDA / SOSPECHOSA / RECHAZADA
    private String hash;
    private String hashPrevio;
}
