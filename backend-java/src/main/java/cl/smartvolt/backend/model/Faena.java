package cl.smartvolt.backend.model;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "faenas")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class Faena {
    @Id
    private String siteId;
    private String nombre;
    private Double latitud;
    private Double longitud;
    private Double radioMetros;
    private Long versionPerimetro;
}
